// blockchain/contracts/BlockchainAuth.sol
pragma solidity ^0.8.19;

contract BlockchainAuth {
    struct User {
        address wallet;
        string username;
        uint256 createdAt;
        uint256 lastLogin;
        bool isActive;
    }
    
    mapping(address => User) public users;
    mapping(string => address) public usernameToAddress;
    
    event UserRegistered(address user, string username);
    event UserLoggedIn(address user);
    
    function register(string memory _username) external {
        require(users[msg.sender].wallet == address(0), "Already registered");
        require(usernameToAddress[_username] == address(0), "Username taken");
        
        users[msg.sender] = User({
            wallet: msg.sender,
            username: _username,
            createdAt: block.timestamp,
            lastLogin: block.timestamp,
            isActive: true
        });
        
        usernameToAddress[_username] = msg.sender;
        emit UserRegistered(msg.sender, _username);
    }
    
    function login() external returns (bool) {
        require(users[msg.sender].wallet != address(0), "Not registered");
        require(users[msg.sender].isActive, "Account inactive");
        
        users[msg.sender].lastLogin = block.timestamp;
        emit UserLoggedIn(msg.sender);
        return true;
    }
    
    function getUser(address _user) external view returns (User memory) {
        return users[_user];
    }
}