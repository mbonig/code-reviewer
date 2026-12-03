## ADDED Requirements

### Requirement: Horizontal runs inside windows
The connection line SHALL run straight and horizontal from the source anchor until it reaches the border of the source window (on the side facing the destination), and SHALL run straight and horizontal from the destination window's border to the declaration anchor. Only the portion between the two window borders MAY curve, rising or falling to the destination's height.

#### Scenario: Destination to the right and lower
- **WHEN** the declaration window is to the right and the declaration is lower than the symbol
- **THEN** the line stays at the symbol's Y until the source window's right border, curves down in the gap, and is horizontal again from the destination window's left border to the declaration

#### Scenario: Destination to the left
- **WHEN** the declaration window is to the left of the source window
- **THEN** the line runs horizontally left to the source window's left border, curves, and enters the destination window horizontally from its right border

#### Scenario: Anchor at the border
- **WHEN** an anchor is clamped to the window body edge
- **THEN** that end has no horizontal run and the curve starts at the edge
