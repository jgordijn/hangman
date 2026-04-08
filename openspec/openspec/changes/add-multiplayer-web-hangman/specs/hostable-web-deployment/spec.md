## ADDED Requirements

### Requirement: The game runs as a browser-accessible web service
The system SHALL run as a web application that players access from a browser without installing a dedicated client.

#### Scenario: Local deployment is reachable from a browser
- **WHEN** the application is started on a laptop for local use
- **THEN** players can open the application in a browser using the deployment address

#### Scenario: Hosted deployment is reachable from remote browsers
- **WHEN** the application is deployed to a hosted server
- **THEN** remote players can access the application from standard web browsers

### Requirement: Room links are shareable across deployments
The system SHALL generate direct room URLs that players can share and use to join the intended room in both local and hosted environments.

#### Scenario: Local room link can be shared on local network
- **WHEN** a host creates a room in a locally running deployment
- **THEN** the room provides a direct URL that can be opened by another player who can reach that deployment address

#### Scenario: Hosted room link can be shared over the internet
- **WHEN** a host creates a room in a hosted deployment
- **THEN** the room provides a direct URL that can be opened by another remote player over the internet

### Requirement: Multiplayer state is coordinated by the deployment host
The system SHALL coordinate room discovery, room membership, and gameplay state through the running application deployment rather than through peer-to-peer browser connections.

#### Scenario: Both players observe shared server-coordinated state
- **WHEN** two players are in the same room
- **THEN** both players receive room and gameplay updates from the same deployment host

### Requirement: Deployment configuration supports local and hosted operation
The system SHALL support configuration of deployment address information required to serve the application and produce valid room links in both laptop-hosted and remote-hosted modes.

#### Scenario: Local deployment uses local address configuration
- **WHEN** the application is started for a local demo
- **THEN** it can be configured to advertise a reachable local address for room sharing

#### Scenario: Hosted deployment uses public address configuration
- **WHEN** the application is started in a hosted environment
- **THEN** it can be configured to advertise a public base URL for room sharing
