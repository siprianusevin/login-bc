// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract Register {
    mapping(address => bool) public registered;

    event Registered(address user);

    function register() public {
        require(!registered[msg.sender], "Already registered");
        registered[msg.sender] = true;
        emit Registered(msg.sender);
    }

    function isRegistered(address user) public view returns (bool) {
        return registered[user];
    }
}
