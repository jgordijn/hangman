## ADDED Requirements

### Requirement: Public lobby lists joinable public rooms
The system SHALL provide a main lobby that displays rooms that are marked public, are waiting for a second player, and still have an open player slot.

#### Scenario: Public waiting room appears in lobby
- **WHEN** a host creates a public room and no second player has joined yet
- **THEN** the room appears in the lobby as a joinable waiting room

#### Scenario: Full or started room is removed from joinable list
- **WHEN** a public room reaches two players or a game has started
- **THEN** the room no longer appears as a joinable waiting room in the lobby

### Requirement: Private rooms remain hidden from discovery
The system SHALL allow hosts to create private rooms that are excluded from lobby listings and random room assignment.

#### Scenario: Private room does not appear in lobby
- **WHEN** a host creates a private room
- **THEN** the room is not shown in the public lobby room list

#### Scenario: Private room is excluded from random join
- **WHEN** a player uses Join Random Room
- **THEN** the system does not assign the player to any private room

### Requirement: Players can create a room with visibility and language settings
The system SHALL let a host create a room by choosing room visibility and game language before the room becomes joinable.

#### Scenario: Host creates a public English room
- **WHEN** a host selects Public visibility and English during room creation
- **THEN** the created room is configured as a public English room

#### Scenario: Host creates a private Dutch room
- **WHEN** a host selects Private visibility and Dutch during room creation
- **THEN** the created room is configured as a private Dutch room

### Requirement: Players can join rooms through direct links
The system SHALL provide a direct room URL for every room and SHALL allow players to join that room from the URL while the room is waiting for a second player.

#### Scenario: Guest joins private room through link
- **WHEN** a guest opens the direct link for a private room that has one open slot
- **THEN** the guest joins that room without using the public lobby

#### Scenario: Full room rejects additional join attempts
- **WHEN** a player opens a direct room link for a room that already has two players
- **THEN** the system informs the player that the room is unavailable for joining

### Requirement: Players can join a random public waiting room
The system SHALL offer a Join Random Room action that assigns the player to one eligible public waiting room when such a room exists.

#### Scenario: Random join assigns a waiting room
- **WHEN** a player selects Join Random Room and at least one eligible public waiting room exists
- **THEN** the system joins the player to one public waiting room with an open player slot

#### Scenario: Random join handles no availability
- **WHEN** a player selects Join Random Room and no eligible public waiting rooms exist
- **THEN** the system informs the player that no public rooms are currently available

### Requirement: Cooperative gameplay is synchronized for both players
The system SHALL maintain a single shared game state per room so that both players see the same word progress, wrong-attempt count, game status, and guess history in real time.

#### Scenario: Correct guess is shared immediately
- **WHEN** one player submits a correct letter guess during an active round
- **THEN** both players see the revealed letter state update for the room

#### Scenario: Incorrect guess is shared immediately
- **WHEN** one player submits an incorrect letter guess during an active round
- **THEN** both players see the shared wrong-attempt count and hangman state update for the room

### Requirement: Guessing alternates between the two players
The system SHALL enforce alternating turns during an active round so only the player whose turn is active can submit the next letter guess.

#### Scenario: Turn passes after a valid guess
- **WHEN** the active player submits a non-duplicate letter during an active round and the round does not end
- **THEN** the next turn is assigned to the other player in the room

#### Scenario: Out-of-turn guess is rejected
- **WHEN** a player tries to guess while it is the other player's turn
- **THEN** the system rejects the guess and indicates whose turn is active

### Requirement: Players can leave a table and return to the saloon
The system SHALL allow a player to leave the active table view and return to the saloon without losing access to the rest of the application.

#### Scenario: Active player returns to saloon
- **WHEN** a player chooses to leave an active or waiting table
- **THEN** the system returns that player to the saloon view



### Requirement: Rooms support rematch without leaving
The system SHALL let the two players start another round from the same room after a round ends.

#### Scenario: Players rematch after a win or loss
- **WHEN** a round ends and the players choose to play again
- **THEN** the system starts a new round in the same room
