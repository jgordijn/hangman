## ADDED Requirements

### Requirement: Room language is chosen during room creation
The system SHALL require the host to choose either Dutch or English when creating a room, and the room SHALL use that language for gameplay.

#### Scenario: Host selects Dutch
- **WHEN** a host creates a room and chooses Dutch
- **THEN** the room is configured to use Dutch words for the round

#### Scenario: Host selects English
- **WHEN** a host creates a room and chooses English
- **THEN** the room is configured to use English words for the round

### Requirement: Lobby and room views show the configured language
The system SHALL display each room's configured language in the lobby and in the room experience so players know which word set is active.

#### Scenario: Lobby shows room language badge
- **WHEN** a public room is listed in the lobby
- **THEN** the room entry shows whether the room is Dutch or English

#### Scenario: Room view shows active language
- **WHEN** a player is inside a room before or during gameplay
- **THEN** the interface shows the configured room language

### Requirement: Rounds use curated common words for the selected language
The system SHALL select each round word from a curated list of common words in the room's configured language.

#### Scenario: Dutch room receives Dutch word
- **WHEN** a Dutch room starts a new round
- **THEN** the selected word comes from the curated Dutch word list

#### Scenario: English room receives English word
- **WHEN** an English room starts a new round
- **THEN** the selected word comes from the curated English word list

### Requirement: Word lists avoid malformed or unsuitable entries
The system SHALL exclude entries that are not appropriate for general hangman play, including malformed tokens, empty values, and non-word artifacts.

#### Scenario: Invalid entry is not used in gameplay
- **WHEN** a candidate word list entry is malformed or unsuitable for hangman play
- **THEN** the system does not use that entry as a game word

### Requirement: Rematches preserve room language
The system SHALL keep the room's selected language when players start another round in the same room.

#### Scenario: English rematch stays English
- **WHEN** players start a rematch in an English room
- **THEN** the next round uses a new English word

#### Scenario: Dutch rematch stays Dutch
- **WHEN** players start a rematch in a Dutch room
- **THEN** the next round uses a new Dutch word
