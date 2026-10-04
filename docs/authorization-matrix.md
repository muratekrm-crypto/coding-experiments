# Authorization matrix

> Generated from `packages/shared/src/authz/matrix.ts` by `pnpm docs:authz`. Do not edit by hand.

Rows are canonical scenarios (a fixed relationship such as "public team, not a team member");
columns are organization roles. ✅ allowed · ❌ denied. Denials that would reveal existence
(non-member, invisible resource) are returned as **404**, other denials as 403/422.
API keys are additionally limited by their scopes.

## Organization

| Scenario            | Action     | owner | admin | member | guest | viewer | non-member |
| ------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| view organization   | read       |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| rename / settings   | update     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| delete organization | delete     |  ✅   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| transfer ownership  | administer |  ✅   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |

## Team

| Scenario                                      | Action     | owner | admin | member | guest | viewer | non-member |
| --------------------------------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| public team, not a team member                | read       |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| private team, not a team member               | read       |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| private team, team member                     | read       |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| create team                                   | create     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| public team, not lead                         | update     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| public team, team lead                        | update     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| archive team, not lead                        | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| manage members / workflow                     | administer |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| archived team is read-only, even for its lead | update     |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| archived team: members / workflow frozen      | administer |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| unarchive team, not lead                      | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| join a public team                            | join       |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| join a private team                           | join       |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |

## Label

| Scenario                                    | Action | owner | admin | member | guest | viewer | non-member |
| ------------------------------------------- | ------ | :---: | :---: | :----: | :---: | :----: | :--------: |
| org-wide label                              | read   |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| create org-wide label                       | create |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| edit org-wide label                         | update |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| label of a private team, not a team member  | read   |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| create label in a private team, team member | create |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| delete team label, plain team member        | delete |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| delete team label, team lead                | delete |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| create label in an archived team            | create |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |

## Custom field

| Scenario                           | Action | owner | admin | member | guest | viewer | non-member |
| ---------------------------------- | ------ | :---: | :---: | :----: | :---: | :----: | :--------: |
| org-wide field definition          | read   |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| define org-wide field              | create |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| define team field, team lead       | create |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| edit team field, plain team member | update |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |

## Issue template

| Scenario                                          | Action | owner | admin | member | guest | viewer | non-member |
| ------------------------------------------------- | ------ | :---: | :---: | :----: | :---: | :----: | :--------: |
| template of a private team, team member           | read   |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| create template, team member                      | create |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| edit own template, plain team member              | update |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| delete someone else's template, plain team member | delete |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| edit own template in an archived team             | update |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |

## Project

| Scenario                                       | Action     | owner | admin | member | guest | viewer | non-member |
| ---------------------------------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| project in a public team, not a project member | read       |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| project in a private team, not a member        | read       |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| explicit project member, private team          | read       |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| create project                                 | create     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| edit project                                   | update     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| delete project, not lead/creator               | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| delete project, creator                        | delete     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| administer project                             | administer |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |

## Issue

| Scenario                                                                           | Action     | owner | admin | member | guest | viewer | non-member |
| ---------------------------------------------------------------------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| issue in public team                                                               | read       |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| issue in private team, not a team member                                           | read       |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| create issue in public team                                                        | create     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| create issue as a team member                                                      | create     |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| edit issue in public team                                                          | update     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| delete issue, not creator                                                          | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| delete own issue (team member)                                                     | delete     |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| delete own issue in an archived team, as its lead (read-only: administrators only) | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| no administer action on issues                                                     | administer |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |

## Document

| Scenario                                                                              | Action     | owner | admin | member | guest | viewer | non-member |
| ------------------------------------------------------------------------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| document in public space                                                              | read       |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| document in private space, space member                                               | read       |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| create in public space                                                                | create     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| edit in public space                                                                  | update     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| delete, not creator                                                                   | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| administer space                                                                      | administer |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| create a page in a private space the user belongs to                                  | create     |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| edit a page in an archived space                                                      | update     |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| delete own page                                                                       | delete     |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| delete someone else's page                                                            | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| delete own page in an archived space, as space admin (read-only: administrators only) | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |

## Channel

| Scenario                                      | Action     | owner | admin | member | guest | viewer | non-member |
| --------------------------------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| public channel, not joined                    | read       |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| private channel, not a member                 | read       |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| create public channel                         | create     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| post in joined public channel                 | comment    |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| rename public channel, not channel admin      | update     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| archive public channel                        | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| manage channel members                        | administer |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| create a public or private channel            | create     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| start a direct message                        | create     |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| join a public channel                         | join       |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| join an archived public channel               | join       |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| read a private channel without being a member | read       |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| rename a group DM as a participant            | update     |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| modify a 1:1 DM                               | update     |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| archive a DM                                  | delete     |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| edit a channel the user created               | update     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |

## API Key

| Scenario                  | Action     | owner | admin | member | guest | viewer | non-member |
| ------------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| another user's key        | read       |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| create key                | create     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| rename another user's key | update     |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| revoke another user's key | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| revoke own key            | delete     |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| no administer action      | administer |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |

## Webhook

| Scenario                    | Action     | owner | admin | member | guest | viewer | non-member |
| --------------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| list endpoints / deliveries | read       |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| create endpoint             | create     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| edit endpoint               | update     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| delete endpoint             | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| no administer action        | administer |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |

## Automation

| Scenario                                  | Action     | owner | admin | member | guest | viewer | non-member |
| ----------------------------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| org-wide rule                             | read       |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| rule of a private team, not a team member | read       |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| org-wide rule                             | create     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| rule of a public team, team lead          | create     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| rule of a public team, not lead           | update     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| rule of an archived team, team lead       | update     |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| org-wide rule                             | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| no administer action                      | administer |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |

## Member management

| Scenario                                     | Action     | owner | admin | member | guest | viewer | non-member |
| -------------------------------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| list members                                 | read       |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| invite a member (member invites disabled)    | create     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| invite a member (member invites enabled)     | create     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| change a member to viewer                    | update     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| change an admin to member                    | update     |  ✅   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| change the owner's role                      | update     |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| remove a member                              | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| leave organization                           | delete     |  ❌   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| transfer ownership to an admin               | administer |  ✅   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| change another admin's role                  | update     |  ✅   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| change own role                              | update     |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| promote someone to owner (only via transfer) | update     |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| remove an admin                              | delete     |  ✅   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| remove the owner                             | delete     |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| transfer ownership to a guest                | administer |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |

## Comment

| Scenario                                     | Action | owner | admin | member | guest | viewer | non-member |
| -------------------------------------------- | ------ | :---: | :---: | :----: | :---: | :----: | :--------: |
| read comments of a readable item             | read   |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| read comments of an item the user cannot see | read   |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| comment on an item open for comments         | create |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| comment on an archived / read-only item      | create |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| edit someone else's comment                  | update |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| edit own comment                             | update |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| delete someone else's comment (moderation)   | delete |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| delete own comment, even on a read-only item | delete |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |

## Space

| Scenario                                  | Action | owner | admin | member | guest | viewer | non-member |
| ----------------------------------------- | ------ | :---: | :---: | :----: | :---: | :----: | :--------: |
| view a public space (not a space member)  | read   |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| view a private space (not a space member) | read   |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| join a public space                       | join   |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| edit a space (not a space admin)          | update |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| edit a space as its space admin           | update |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| create a space                            | create |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |

## Message

| Scenario                                       | Action     | owner | admin | member | guest | viewer | non-member |
| ---------------------------------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| read messages as a channel member              | read       |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| read a public channel without joining          | read       |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| post as a channel member                       | create     |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| post without joining                           | create     |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| post in an archived channel                    | create     |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| react / reply in thread                        | comment    |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| pin / unpin                                    | administer |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| edit own message                               | update     |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| edit someone else's message                    | update     |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| delete own message                             | delete     |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| delete someone else's message (moderation)     | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| delete someone else's message as channel admin | delete     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |

## Invitation

| Scenario                                      | Action | owner | admin | member | guest | viewer | non-member |
| --------------------------------------------- | ------ | :---: | :---: | :----: | :---: | :----: | :--------: |
| list pending invitations                      | read   |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| invite a member when members may invite       | create |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| invite an admin when members may invite       | create |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| cancel an invitation (members may not invite) | delete |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |

## Dashboard

| Scenario                              | Action | owner | admin | member | guest | viewer | non-member |
| ------------------------------------- | ------ | :---: | :---: | :----: | :---: | :----: | :--------: |
| create a dashboard                    | create |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| open own private dashboard            | read   |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| open someone else's private dashboard | read   |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| open a shared dashboard               | read   |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| edit someone else's shared dashboard  | update |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |

## Saved view

| Scenario                           | Action | owner | admin | member | guest | viewer | non-member |
| ---------------------------------- | ------ | :---: | :---: | :----: | :---: | :----: | :--------: |
| delete someone else's private view | delete |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| edit own view                      | update |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |

## Integration

| Scenario               | Action     | owner | admin | member | guest | viewer | non-member |
| ---------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| view integrations      | read       |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| connect an integration | create     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| unsupported action     | administer |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |

## Audit log

| Scenario                             | Action | owner | admin | member | guest | viewer | non-member |
| ------------------------------------ | ------ | :---: | :---: | :----: | :---: | :----: | :--------: |
| read the audit log                   | read   |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| delete audit entries (never allowed) | delete |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |

## Notes

- **Owner/Admin** can see private teams and private document spaces (organization administration) but
  **not** private channels or direct messages they are not part of.
- **Guests** only see teams, spaces and channels they were explicitly added to (and projects of
  those teams or that they are a member of); they cannot see org-wide (team-less) projects or join
  public teams, spaces and channels. Where they belong they contribute like members (issues,
  comments, documents, messages) and they can start direct messages, but they cannot create teams,
  projects, spaces, channels, dashboards, saved views or API keys. They can list the member
  directory, with other members’ email addresses hidden.
- **Viewers** are read-only for shared work: they cannot create, edit or delete issues, comments,
  documents, projects, teams, spaces or channels, and cannot post, react or start direct messages in
  chat. They read what members can read (public teams, spaces and channels, org-wide projects), may
  join public teams, spaces and channels, and may create, share and manage their **own** dashboards
  and saved views. Other members’ email addresses are hidden from them in the member directory.
- Archived teams/spaces/channels are read-only for everyone; managers can unarchive. Owners and
  admins can still delete issues and pages in them (moderation).
