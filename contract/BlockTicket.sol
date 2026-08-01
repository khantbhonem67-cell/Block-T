// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

// Chainlink price feed interface — used to display live ETH/USD on the dashboard
interface AggregatorV3Interface {
    function latestRoundData()
        external
        view
        returns (
            uint80 roundId,
            int256 answer,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        );
}

contract BlockTicket is ERC721, Ownable {

    // ==========================
    // State Variables
    // ==========================
    uint256 public nextEventId = 1;
    uint256 public nextTicketId = 1;

    AggregatorV3Interface internal priceFeed;

    // ==========================
    // Structs
    // ==========================
    struct EventInfo {
        uint256 eventId;
        string eventName;
        string location;
        uint256 eventDate;
        uint256 ticketPrice;
        uint256 capacity;
        uint256 ticketsSold;
        uint256 ticketsCheckedIn;
        address host;      
        bool active;
    }

    struct Ticket {
        uint256 ticketId;
        uint256 eventId;
        bool checkedIn;
    }

    // ==========================
    // Mappings & Lists
    // ==========================
    mapping(uint256 => EventInfo) public events;
    mapping(uint256 => Ticket) public tickets;

    // How much of each event's revenue has already been withdrawn (supports partial/repeat withdrawals)
    mapping(uint256 => uint256) public totalWithdrawn;

    // Global organizers — platform-wide authority, same tier as the owner (except for money)
    mapping(address => bool) public organizers;
    address[] private organizerList;

    // Per-event organizers — added by that event's host, scoped to that event only
    mapping(uint256 => mapping(address => bool)) public eventOrganizers;
    mapping(uint256 => address[]) private eventOrganizerList;

    // ==========================
    // Events
    // ==========================
    event EventCreated(uint256 eventId, string eventName, address host);
    event TicketMinted(uint256 ticketId, address owner);
    event TicketCheckedIn(uint256 ticketId);
    event OrganizerAdded(address organizer);
    event OrganizerRemoved(address organizer);
    event EventOrganizerAdded(uint256 indexed eventId, address organizer);
    event EventOrganizerRemoved(uint256 indexed eventId, address organizer);
    event RevenueWithdrawn(uint256 indexed eventId, address indexed recipient, uint256 amount);

    // ==========================
    // Constructor
    // ==========================
    constructor() ERC721("Block Ticket", "BTK") Ownable(msg.sender) {
        // Chainlink ETH/USD price feed on Sepolia
        priceFeed = AggregatorV3Interface(0x694AA1769357215DE4FAC081bf1f309aDC325306);
    }

    // ==========================
    // Modifiers
    // ==========================
    modifier eventExists(uint256 eventId) {
        require(events[eventId].eventId != 0, "Event does not exist");
        _;
    }

    modifier eventActive(uint256 eventId) {
        require(events[eventId].active, "Event is not active");
        _;
    }

    // Allowed for: this event's host, a global organizer, the owner, or an
    // organizer this specific host added. Used for day-to-day event control
    // (activate/deactivate, check-in) — not for money.
    modifier onlyEventAuthority(uint256 eventId) {
        require(
            msg.sender == events[eventId].host ||
            organizers[msg.sender] ||
            msg.sender == owner() ||
            eventOrganizers[eventId][msg.sender],
            "Not authorized for this event"
        );
        _;
    }

    // Stricter than onlyEventAuthority — deliberately excludes per-event
    // organizers. Door staff added just to scan tickets should never be able
    // to withdraw that event's funds.
    modifier onlyEventFinancialAuthority(uint256 eventId) {
        require(
            msg.sender == events[eventId].host ||
            organizers[msg.sender] ||
            msg.sender == owner(),
            "Not authorized to withdraw for this event"
        );
        _;
    }

    modifier onlyAdminOrOrganizer() {
        require(
            msg.sender == owner() || organizers[msg.sender],
            "Not authorized: Admin or Organizer only"
        );
        _;
    }

    modifier onlyEventHost(uint256 eventId) {
        require(
            msg.sender == events[eventId].host,
            "Only event host can do this"
        );
        _;
    }

    // ==========================
    // Chainlink Oracle
    // ==========================
    function getLatestEthPrice() public view returns (uint256) {
        (, int256 price, , , ) = priceFeed.latestRoundData();
        return uint256(price * 1e10);
    }

    // ==========================
    // Global Organizer Management
    // ==========================
    function addOrganizer(address _organizer) public onlyAdminOrOrganizer {
        if (!organizers[_organizer]) {
            organizers[_organizer] = true;
            organizerList.push(_organizer);
            emit OrganizerAdded(_organizer);
        }
    }

    function removeOrganizer(address _organizer) public onlyAdminOrOrganizer {
        organizers[_organizer] = false;

        for (uint256 i = 0; i < organizerList.length; i++) {
            if (organizerList[i] == _organizer) {
                organizerList[i] = organizerList[organizerList.length - 1];
                organizerList.pop();
                break;
            }
        }
        emit OrganizerRemoved(_organizer);
    }

    function getOrganizers() public view returns (address[] memory) {
        return organizerList;
    }

    // ==========================
    // Per-Event Organizer Management (host only)
    // ==========================
    function addEventOrganizer(uint256 eventId, address _organizer)
        public
        eventExists(eventId)
        onlyEventHost(eventId)
    {
        require(_organizer != address(0), "Invalid address");
        require(!eventOrganizers[eventId][_organizer], "Already an event organizer");

        eventOrganizers[eventId][_organizer] = true;
        eventOrganizerList[eventId].push(_organizer);

        emit EventOrganizerAdded(eventId, _organizer);
    }

    function removeEventOrganizer(uint256 eventId, address _organizer)
        public
        eventExists(eventId)
        onlyEventHost(eventId)
    {
        require(eventOrganizers[eventId][_organizer], "Not an event organizer");
        require(_organizer != events[eventId].host, "Cannot remove event host");

        eventOrganizers[eventId][_organizer] = false;

        address[] storage list = eventOrganizerList[eventId];
        for (uint256 i = 0; i < list.length; i++) {
            if (list[i] == _organizer) {
                list[i] = list[list.length - 1];
                list.pop();
                break;
            }
        }

        emit EventOrganizerRemoved(eventId, _organizer);
    }

    function getEventOrganizers(uint256 eventId)
        public
        view
        eventExists(eventId)
        returns (address[] memory)
    {
        return eventOrganizerList[eventId];
    }

    function isEventOrganizer(uint256 eventId, address _address)
        public
        view
        returns (bool)
    {
        return eventOrganizers[eventId][_address];
    }

    // ==========================
    // Event Creation & Ticket Minting
    // ==========================

    // Anyone can create an event — the creator becomes that event's host,
    // with control over only this event (not the whole platform).
    function createEvent(
        string memory _eventName,
        string memory _location,
        uint256 _eventDate,
        uint256 _ticketPrice,
        uint256 _capacity
    ) public {
        events[nextEventId] = EventInfo({
            eventId: nextEventId,
            eventName: _eventName,
            location: _location,
            eventDate: _eventDate,
            ticketPrice: _ticketPrice,
            capacity: _capacity,
            ticketsSold: 0,
            ticketsCheckedIn: 0,
            host: msg.sender,
            active: true
        });

        emit EventCreated(nextEventId, _eventName, msg.sender);
        nextEventId++;
    }

    function mintTicket(uint256 eventId)
        public
        payable
        eventExists(eventId)
        eventActive(eventId)
    {
        EventInfo storage currentEvent = events[eventId];

        require(currentEvent.ticketsSold < currentEvent.capacity, "Event is sold out");
        require(msg.value == currentEvent.ticketPrice, "Incorrect ticket price");

        _safeMint(msg.sender, nextTicketId);

        tickets[nextTicketId] = Ticket({
            ticketId: nextTicketId,
            eventId: eventId,
            checkedIn: false
        });

        currentEvent.ticketsSold++;

        emit TicketMinted(nextTicketId, msg.sender);
        nextTicketId++;
    }

    // ==========================
    // Check-In & Verification
    // ==========================
    function checkIn(uint256 ticketId) public {
        require(_ownerOf(ticketId) != address(0), "Ticket does not exist");
        require(!tickets[ticketId].checkedIn, "Ticket already checked in");

        uint256 eventId = tickets[ticketId].eventId;

        require(
            msg.sender == events[eventId].host ||
            organizers[msg.sender] ||
            msg.sender == owner() ||
            eventOrganizers[eventId][msg.sender],
            "Not authorized for this event"
        );

        tickets[ticketId].checkedIn = true;
        events[eventId].ticketsCheckedIn++;

        emit TicketCheckedIn(ticketId);
    }

    function verifyTicket(uint256 ticketId) public view returns (bool) {
        if (_ownerOf(ticketId) == address(0) || tickets[ticketId].checkedIn) {
            return false;
        }
        return true;
    }

    // ==========================
    // View Functions & Getters
    // ==========================
    function getEvent(uint256 eventId)
        public
        view
        eventExists(eventId)
        returns (
            uint256 id,
            string memory name,
            string memory loc,
            uint256 date,
            uint256 price,
            uint256 cap,
            uint256 sold,
            uint256 checkedInCount,
            address host,
            bool isActive
        )
    {
        EventInfo memory e = events[eventId];
        return (
            e.eventId,
            e.eventName,
            e.location,
            e.eventDate,
            e.ticketPrice,
            e.capacity,
            e.ticketsSold,
            e.ticketsCheckedIn,
            e.host,
            e.active
        );
    }

    function getTicket(uint256 ticketId)
        public
        view
        returns (uint256, uint256, address, bool)
    {
        return (
            tickets[ticketId].ticketId,
            tickets[ticketId].eventId,
            ownerOf(ticketId),
            tickets[ticketId].checkedIn
        );
    }

    function totalEvents() public view returns (uint256) {
        return nextEventId - 1;
    }

    function totalTickets() public view returns (uint256) {
        return nextTicketId - 1;
    }

    // ==========================
    // Event Control & Revenue Withdrawal
    // ==========================
    function deactivateEvent(uint256 eventId)
        public
        eventExists(eventId)
        onlyEventAuthority(eventId)
    {
        events[eventId].active = false;
    }

    function activateEvent(uint256 eventId)
        public
        eventExists(eventId)
        onlyEventAuthority(eventId)
    {
        events[eventId].active = true;
    }

    // Host, global organizer, or owner only — per-event (door staff) organizers
    // are excluded on purpose, so scanning tickets never implies access to funds.
    function withdrawEventRevenue(uint256 eventId)
        public
        eventExists(eventId)
        onlyEventFinancialAuthority(eventId)
    {
        EventInfo storage currentEvent = events[eventId];

        uint256 currentRevenue = currentEvent.ticketsSold * currentEvent.ticketPrice;
        uint256 availableRevenue = currentRevenue - totalWithdrawn[eventId];

        require(availableRevenue > 0, "No revenue available to withdraw");

        totalWithdrawn[eventId] = currentRevenue;

        (bool success, ) = payable(msg.sender).call{value: availableRevenue}("");
        require(success, "Transfer failed");

        emit RevenueWithdrawn(eventId, msg.sender, availableRevenue);
    }

    function getAvailableRevenue(uint256 eventId)
        public
        view
        eventExists(eventId)
        returns (uint256)
    {
        EventInfo storage currentEvent = events[eventId];
        uint256 currentRevenue = currentEvent.ticketsSold * currentEvent.ticketPrice;
        return currentRevenue - totalWithdrawn[eventId];
    }

    function systemBalance() public view returns (uint256) {
        return address(this).balance;
    }

    receive() external payable {}
}
