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

| Scenario                                 | Action     | owner | admin | member | guest | viewer | non-member |
| ---------------------------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| issue in public team                     | read       |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| issue in private team, not a team member | read       |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| create issue in public team              | create     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| create issue as a team member            | create     |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| edit issue in public team                | update     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| delete issue, not creator                | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| delete own issue (team member)           | delete     |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| no administer action on issues           | administer |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |

## Document

| Scenario                                | Action     | owner | admin | member | guest | viewer | non-member |
| --------------------------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| document in public space                | read       |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| document in private space, space member | read       |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| create in public space                  | create     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| edit in public space                    | update     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| delete, not creator                     | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| administer space                        | administer |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |

## Channel

| Scenario                                 | Action     | owner | admin | member | guest | viewer | non-member |
| ---------------------------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| public channel, not joined               | read       |  ✅   |  ✅   |   ✅   |  ❌   |   ✅   |     ❌     |
| private channel, not a member            | read       |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| create public channel                    | create     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| post in joined public channel            | comment    |  ✅   |  ✅   |   ✅   |  ✅   |   ❌   |     ❌     |
| rename public channel, not channel admin | update     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| archive public channel                   | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| manage channel members                   | administer |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |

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

## Member management

| Scenario                                  | Action     | owner | admin | member | guest | viewer | non-member |
| ----------------------------------------- | ---------- | :---: | :---: | :----: | :---: | :----: | :--------: |
| list members                              | read       |  ✅   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| invite a member (member invites disabled) | create     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| invite a member (member invites enabled)  | create     |  ✅   |  ✅   |   ✅   |  ❌   |   ❌   |     ❌     |
| change a member to viewer                 | update     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| change an admin to member                 | update     |  ✅   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| change the owner's role                   | update     |  ❌   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |
| remove a member                           | delete     |  ✅   |  ✅   |   ❌   |  ❌   |   ❌   |     ❌     |
| leave organization                        | delete     |  ❌   |  ✅   |   ✅   |  ✅   |   ✅   |     ❌     |
| transfer ownership to an admin            | administer |  ✅   |  ❌   |   ❌   |  ❌   |   ❌   |     ❌     |

## Notes

- **Owner/Admin** can see private teams and private document spaces (organization administration) but
  **not** private channels or direct messages they are not part of.
- **Guests** only see teams, spaces and channels they were explicitly added to, and cannot browse the
  member directory or org-wide (team-less) projects.
- **Viewers** are read-only: no create/update/delete, no comments, no chat posts.
- Archived teams/spaces/channels are read-only for everyone; managers can unarchive.
