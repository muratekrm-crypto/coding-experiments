# NEXUS user guide

NEXUS is a collaborative workspace for teams: issue tracking, projects and roadmaps, documents and
databases, chat, dashboards and automations, all under one permission model. This guide explains
how to use it from the web app.

Conventions used below:

- Button and menu names are written exactly as they appear in the English interface, in **bold**.
- **Ctrl/⌘** means Ctrl on Windows and Linux and ⌘ (Command) on macOS.
- "G then I" means press G, release it, and press I within about a second.
- Some actions depend on your role. When a button is missing or a page is read-only, see
  [Roles and permissions](#3-roles-and-permissions).

## Contents

1. [Getting started](#1-getting-started)
2. [Finding your way around](#2-finding-your-way-around)
3. [Roles and permissions](#3-roles-and-permissions)
4. [Teams and issues](#4-teams-and-issues)
5. [Projects](#5-projects)
6. [Documents](#6-documents)
7. [Databases](#7-databases)
8. [Chat](#8-chat)
9. [Inbox and notifications](#9-inbox-and-notifications)
10. [Dashboards](#10-dashboards)
11. [Automations](#11-automations)
12. [Administration and settings](#12-administration-and-settings)
13. [Limits, data retention and accessibility](#13-limits-data-retention-and-accessibility)
14. [API access](#14-api-access)

---

## 1. Getting started

### Create an account

1. Open the app and choose **Create account** (or go to `/register`).
2. Enter your **Full name**, **Email** and **Password**. Passwords need at least 10 characters,
   and very common passwords are refused.
3. Select **Create account**. You are signed in right away.

If you arrived from an invitation link, the email field is pre-filled and you are taken back to
the invitation afterwards.

### Sign in

On the **Sign in to NEXUS** page you can:

- **Sign in with a password.** Enter your email and password. Leave **Keep me signed in** checked
  to stay signed in for up to 30 days of inactivity (90 days at most); without it the session
  ends after a day of inactivity (7 days at most).
- **Get a sign-in link.** Enter your email and choose **Email me a sign-in link**. The link works
  once and expires after 15 minutes.
- **Use single sign-on.** If your administrator configured GitHub or Google sign-in, buttons named
  **Continue with GitHub** / **Continue with Google** appear under "or continue with". An existing
  account is only linked when the provider confirms the same verified email address.

Forgot your password? Choose **Forgot password?**, enter your email and follow the link in the
email (valid for 1 hour). Resetting a password signs you out on every device. This is also how an
account created through single sign-on can get a password.

### Verify your email

After signing up you receive a verification email (the link is valid for 48 hours). Until you
open it, a banner at the top of the app reads "Please verify your email address" with a
**Resend email** button. Accepting an invitation or signing in with an email link also verifies
your address.

### Create a workspace

A workspace is called an **organization**. Everyone can create one and belong to several.

1. If you are not in any organization yet, you land on **Create your organization**. Otherwise
   open the organization switcher (top of the sidebar) and choose **Create organization**.
2. Enter the **Organization name**. The **URL** (lowercase letters, digits and dashes) is filled
   in for you and can be changed.
3. Select **Create organization**.

You become the organization's **Owner**. New organizations start with one public team named after
the organization (with the default workflow), a public document space called **General** and a
public **#general** channel.

### Join a workspace by invitation

Invitations arrive by email and are valid for 7 days by default (an admin can change this between
1 and 30 days).

1. Open the link in the invitation email. It shows the organization, the invited email address,
   the role you will get and when the invitation expires.
2. If you are not signed in, choose **Create account** or **Sign in**. You must be signed in with
   the invited email address.
3. Select **Continue**. You are taken to the new organization. Everyone except guests is also added
   to the **#general** channel.

Without the link: once your email address is verified, **Create your organization** also lists the
pending invitations sent to it under **You have been invited**, each with **Accept** (the same
checks apply: the invitation must still be valid, and you can belong to at most 100
organizations).

### Switch workspaces

- Use the organization switcher at the top of the sidebar, or
- open the command palette (Ctrl/⌘ K) and run **Switch organization: _name_**.

NEXUS remembers the last organization you used and opens it next time.

---

## 2. Finding your way around

### The sidebar

From top to bottom:

| Area                     | What it contains                                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Organization switcher    | Switch organization, **Create organization**                                                                                                      |
| **Search…**              | Opens the command palette                                                                                                                         |
| Primary navigation       | **Inbox** (with unread count), **My issues**, **Projects**, **Calendar**, **Documents**, **Chat**, **Dashboards**, **Automations**, **Settings**  |
| **Your teams**           | Each team you belong to, expandable to **All issues**, **Active**, **Backlog** and **Board**; **Browse teams** lists public teams to join         |
| **Favorites**            | Pages you starred (shown once you have favorites)                                                                                                 |
| **Spaces**               | Document spaces you belong to, each with its page tree and a "New page in _space_" button; the heading opens the Documents home                   |
| **Channels**             | Your channels with unread and mention counts; the **Add channels** menu offers **Browse channels**, **Create a channel** and **Mark all as read** |
| **Direct messages**      | Your one-to-one and group conversations; **New message** starts one                                                                               |
| Your name (account menu) | **Account**, **Keyboard shortcuts**, **Theme**, **Language**, **Sign out**                                                                        |

On narrow screens the sidebar is hidden behind the **Open navigation** button at the top left.

### Command palette

Press **Ctrl/⌘ K** (or **/**, or select **Search…** in the sidebar) to open the command palette.
Type to filter; use the arrow keys and Enter to run a command.

- **Search results** for the typed text appear first, grouped by type (issues, projects,
  documents, teams, people, channels, messages), followed by **Search everywhere for "…"**, which
  opens the full search page.
- **Navigate**: every page of the primary navigation.
- **Organizations**: switch organization, **Create organization**.
- **Preferences**: Theme: Light / Dark / System.
- **Help**: **Keyboard shortcuts**.
- Commands contributed by the page you are on, for example **New issue**, **Browse channels**,
  **Create a channel**, **New message**, **New dashboard**, **Edit layout** (on a dashboard),
  **New automation**, and on the Inbox **Mark all read**, **Inbox shortcuts** and the
  All / Unread / Archived filters.

### Search

Open the search page with **G then /**, or **Search everywhere** in the command palette.

- Search covers issues, projects, documents, messages, people, teams and channels, and only
  returns what you are allowed to read.
- Narrow the results with **Result type**, **Team** and **Project**.
- Typing an issue identifier such as `ENG-42` puts that issue first.
- Your 10 most recent searches are listed when the box is empty; **Clear** removes them.

| Syntax              | Meaning                                                          |
| ------------------- | ---------------------------------------------------------------- |
| `deploy pipeline`   | Both words (the last word also matches as a prefix, e.g. `pipe`) |
| `"release notes"`   | Exact phrase                                                     |
| `-draft`            | Exclude a word                                                   |
| `design or roadmap` | Either word                                                      |

Search text is limited to 200 characters.

### Keyboard shortcuts

Press **?** anywhere (outside a text field) to see the shortcuts reference. Single-key shortcuts
never fire while you are typing in a field.

**Global**

| Keys     | Action                             |
| -------- | ---------------------------------- |
| Ctrl/⌘ K | Open or close the command palette  |
| /        | Open the command palette to search |
| ?        | Keyboard shortcuts                 |
| C        | New issue (quick create)           |
| G then I | Inbox                              |
| G then M | My issues                          |
| G then P | Projects                           |
| G then L | Calendar                           |
| G then D | Documents                          |
| G then C | Chat                               |
| G then B | Dashboards                         |
| G then / | Search                             |
| G then S | Settings                           |

**Issue lists** (team pages, My issues, project issues, saved views)

| Keys                         | Action                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------ |
| J / K, or ↓ / ↑ in the list  | Next / previous issue                                                          |
| Shift+J / Shift+K, Shift+↓/↑ | Extend the selection                                                           |
| Home / End                   | First / last issue                                                             |
| Enter                        | Open the focused issue                                                         |
| X                            | Select or deselect the focused issue                                           |
| Ctrl/⌘ A                     | Select all issues in the list                                                  |
| Esc                          | Clear the selection                                                            |
| S / A / P / L                | Change status / assignee / priority / labels of the focused or selected issues |
| Shift+F10 or the Menu key    | Open the issue's actions menu (right-click works too)                          |

**Issue board and calendar**

| Keys                  | Action                                                                     |
| --------------------- | -------------------------------------------------------------------------- |
| Space or Enter        | Pick up the focused card                                                   |
| Arrow keys            | Board: move the card between columns and positions. Calendar: choose a day |
| Space or Enter        | Drop the card                                                              |
| Esc                   | Cancel the move                                                            |
| O                     | Open the focused issue                                                     |
| Arrow keys (calendar) | Move between days when no issue is picked up                               |

**Issue page**

| Keys          | Action                                       |
| ------------- | -------------------------------------------- |
| S / A / P / L | Change status / assignee / priority / labels |
| Enter / Esc   | Save / cancel while editing the title        |

**Text editors**

| Keys           | Action                                                     |
| -------------- | ---------------------------------------------------------- |
| /              | Insert a block (documents, issue and project descriptions) |
| @              | Mention someone                                            |
| Ctrl/⌘ B, I, U | Bold, italic, underline (no underline in chat)             |
| Ctrl/⌘ Enter   | Submit (create issue, send or save a comment)              |
| Esc            | Cancel editing a comment                                   |

**Chat**

| Keys                         | Action                                    |
| ---------------------------- | ----------------------------------------- |
| Enter                        | Send                                      |
| Shift+Enter                  | New line                                  |
| ↑ in an empty composer       | Edit your last message                    |
| Enter / Esc while editing    | Save / cancel                             |
| ↑ ↓ PageUp PageDown Home End | Move between messages in the message list |
| Esc                          | Close the thread panel                    |

**Inbox**

| Keys         | Action                                            |
| ------------ | ------------------------------------------------- |
| J / K, ↓ / ↑ | Next / previous notification                      |
| Home / End   | First / last notification                         |
| Enter        | Open the notification                             |
| E            | Archive (in **Archived**: move back to the inbox) |
| U            | Mark read / unread                                |
| X            | Select the notification                           |
| Shift+I      | Mark all read                                     |
| Esc          | Clear the selection or close the preview          |

**Documents page tree**

| Keys                      | Action                                                  |
| ------------------------- | ------------------------------------------------------- |
| ↑ / ↓, Home / End         | Move between pages                                      |
| → / ←                     | Expand / collapse, or go to the first sub-page / parent |
| Enter or Space            | Open the page                                           |
| A letter                  | Jump to the next page starting with it                  |
| Alt+Shift+↑ / ↓           | Move the page up / down                                 |
| Alt+Shift+→               | Nest the page under the page above it                   |
| Alt+Shift+←               | Move the page out of its parent                         |
| Shift+F10 or the Menu key | Page actions                                            |

**Database tables**

| Keys                          | Action                                                       |
| ----------------------------- | ------------------------------------------------------------ |
| Arrow keys                    | Move between cells                                           |
| PageUp / PageDown             | Move 10 rows                                                 |
| Home / End                    | First / last cell of the row (with Ctrl/⌘: first / last row) |
| Enter or F2                   | Edit the cell (on a column header: open the column menu)     |
| Typing                        | Start editing a text, number, date or URL cell               |
| Space                         | Toggle a checkbox                                            |
| Delete / Backspace            | Clear the cell                                               |
| Ctrl/⌘ Enter                  | Open the row                                                 |
| Enter / Tab / Shift+Tab / Esc | While editing: save and move down / right / left, or cancel  |

**Elsewhere**

| Where                      | Keys                                                                                                                  |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Search page                | J / K, or ↑ / ↓ / Home / End, move between results; Esc clears the search box                                         |
| Project milestones         | Alt+↑ / Alt+↓ move a milestone; Alt+Home / Alt+End move it to the top / bottom                                        |
| Project roadmap            | Space or Enter picks up a milestone, ← / → move it a day (Shift: a week), Space or Enter drops, Esc cancels           |
| Dashboard (editing layout) | On a widget's move handle, arrow keys move it and Shift+arrow keys resize it; on the resize handle, arrow keys resize |
| Workflow editor            | Space or Enter picks up a state, arrow keys move it, Space or Enter drops, Esc cancels                                |

### Theme, language and time zone

- **Theme**: choose **System**, **Light** or **Dark** from the account menu, the command palette
  or **Settings → My account → Profile**. The choice is remembered in your browser and saved to
  your profile.
- **Language**: English or Türkçe (Turkish), from the account menu or your profile. Without a
  choice, NEXUS follows your browser's language. Emails use the language of your profile.
- **Time zone**: set it under **Settings → My account → Profile → Time zone**. It is used for the
  daily email digest, times in emails, the dashboard **Overview** figures ("due this week",
  "overdue"), the audit log, API key expiry dates and the local time on your own profile. Other
  times in the app are shown in your browser's time zone.

### Real-time updates and offline use

Changes made by others appear without reloading. If the connection drops, a small "Reconnecting…"
or "Offline" indicator appears at the bottom of the screen; documents keep your edits and sync them
when you are back online.

---

## 3. Roles and permissions

Each person has one role per organization:

| Role       | In plain language                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------------------- |
| **Owner**  | Full control, including deleting the organization and transferring ownership. There is exactly one owner.     |
| **Admin**  | Manages members, settings, integrations, webhooks and the audit log; can see and manage all teams and spaces. |
| **Member** | Creates and edits teams, projects, documents and conversations.                                               |
| **Guest**  | Works only in the teams, spaces and channels they were added to.                                              |
| **Viewer** | Reads public content; cannot post, comment or edit.                                                           |

What each role can do:

| Capability                                                    |         Owner          |            Admin            | Member                                 | Guest                                  | Viewer |
| ------------------------------------------------------------- | :--------------------: | :-------------------------: | -------------------------------------- | -------------------------------------- | :----: |
| Read public teams, projects, spaces and public channels       |          Yes           |             Yes             | Yes                                    | Only teams/spaces/channels they are in |  Yes   |
| See private teams and private spaces they are not a member of |          Yes           |             Yes             | No                                     | No                                     |   No   |
| Create, edit and comment on issues                            |          Yes           |             Yes             | Yes                                    | In teams they belong to                |   No   |
| Delete issues                                                 |          Any           |             Any             | Their own, or any in teams they lead   | Their own                              |   No   |
| Create teams, projects, spaces and channels                   |          Yes           |             Yes             | Yes                                    | No                                     |   No   |
| Edit projects; post project updates                           |          Yes           |             Yes             | Yes                                    | No                                     |   No   |
| Delete projects                                               |          Any           |             Any             | Ones they lead or created              | No                                     |   No   |
| Create and edit pages                                         |          Yes           |             Yes             | Yes                                    | In spaces they belong to               |   No   |
| Post in chat, react, start direct messages                    |          Yes           |             Yes             | Yes                                    | Yes, where they are a member           |   No   |
| Create dashboards and saved views                             |          Yes           |             Yes             | Yes                                    | No                                     |  Yes   |
| See automations / manage org-wide automations                 |       Yes / Yes        |          Yes / Yes          | Yes / No (team rules if team lead)     | No                                     |   No   |
| Create API keys                                               |          Yes           |             Yes             | Yes                                    | No                                     |   No   |
| Invite people                                                 |          Yes           |             Yes             | If **Members can invite people** is on | No                                     |   No   |
| Change roles and remove members                               | Everyone but the owner | Members, guests and viewers | No                                     | No                                     |   No   |
| Organization settings, webhooks, integrations, audit log      |          Yes           |             Yes             | No                                     | No                                     |   No   |
| Transfer ownership, delete the organization                   |          Yes           |             No              | No                                     | No                                     |   No   |

Roles inside an area:

- **Team lead** (a member who leads a team): edits the team's settings, members, workflow, labels,
  custom fields, templates and automation rules, and can archive the team. Guests and viewers can
  only be plain team members.
- **Space admin**: edits the space, manages its members and can archive it.
- **Channel admin**: renames the channel, manages its members, archives it and can delete other
  people's messages. The creator of a channel becomes its admin.

Private areas:

- A **private team** is visible only to its members (and to owners and admins). Its issues,
  labels and templates are hidden from everyone else.
- A **private space** is visible only to its members (and to owners and admins).
- A **private channel** and all direct messages are visible only to their members. Owners and
  admins do not see private channels they are not in.
- A project is visible to everyone who can see at least one of its teams, to its explicit
  members, and to owners and admins. A project without any team is visible to members and
  viewers, but not to guests.
- Guests can see the member list but not other people's email addresses (neither can viewers).

The full rule set is in the [authorization matrix](authorization-matrix.md). When you open
something you cannot see, NEXUS shows "Not found" rather than revealing that it exists.

---

## 4. Teams and issues

### Teams

A team owns issues, a workflow, labels, templates and custom fields. Each team has a **Key** of
2–6 letters or digits (starting with a letter) that prefixes its issue identifiers, for example
`ENG-42`.

- **Join a team**: expand **Your teams → Browse teams** in the sidebar and select **Join**, or use
  **Join team** on a team page. Public teams can be joined by members and viewers; owners and
  admins can also join private teams.
- **Team pages**: open a team from the sidebar. The tabs are **All issues**, **Active** (started
  issues, grouped by assignee), **Backlog** (backlog and todo issues), **Board** and **Projects**
  (projects linked to the team).
- **Create or configure teams** under **Settings → Teams** (see
  [Teams settings](#teams-labels-templates-and-custom-fields)).

### Workflows and statuses

Every issue has a status from its team's workflow. Statuses belong to five categories:

| Category (status type) | Shown on issues as | Meaning                         |
| ---------------------- | ------------------ | ------------------------------- |
| Backlog                | Backlog            | Ideas and work not yet planned  |
| Unstarted              | Todo               | Planned work that has not begun |
| Started                | In progress        | Work in progress                |
| Completed              | Done               | Finished work                   |
| Canceled               | Canceled           | Work that will not be done      |

New teams get **Backlog** (the default for new issues), **Todo**, **In Progress**, **In Review**,
**Done** and **Canceled**. Status icons differ by shape, not only by color.

### Create issues

- Press **C** anywhere, run **New issue** from the command palette, or select **New issue** on a
  team page or in **My issues**.
- On a team board, use **New issue in _status_** at the top of a column.
- On a project's **Issues** tab, **New issue** adds the issue to that project. Pressing **C** on
  any tab of an active project also fills in the project (and one of its teams you belong to).
- On an issue page, **Add sub-issue** creates a child issue.

In the **New issue** dialog:

1. Pick the **Team** (defaults to the team you are viewing, or a team of the project you are
   viewing).
2. Optionally choose a **Template**. Its title, description and default properties are filled in.
3. Enter the **Issue title** and an optional description (type **@** to mention someone).
4. Set properties with the buttons below: status, priority, assignee, labels, project, estimate,
   due date.
5. Select **Create issue** or press **Ctrl/⌘ Enter**. Turn on **Create more** to keep the dialog
   open for the next issue.

Issues can also be created by email (see [Integrations](#integrations)).

### Issue fields

| Field             | Notes                                                                                    |
| ----------------- | ---------------------------------------------------------------------------------------- |
| **Status**        | A workflow state of the issue's team                                                     |
| **Priority**      | No priority, Urgent, High, Medium, Low                                                   |
| **Assignee**      | One person who can access the team (**Assign to me** is at the top of the picker)        |
| **Labels**        | Organization-wide labels plus the team's own labels; at most 20 per issue                |
| **Estimate**      | Points: 0, 1, 2, 3, 5, 8, 13, 21, or type any number up to 1000 for a custom estimate    |
| **Due date**      | Shown as "Overdue" once passed                                                           |
| **Start date**    | Set on the issue page; cannot be after the due date                                      |
| **Project**       | One project                                                                              |
| **Milestone**     | A milestone of the issue's project                                                       |
| **Parent issue**  | Makes the issue a sub-issue                                                              |
| **Team**          | Changing it moves the issue to another team                                              |
| **Custom fields** | Extra fields defined by your organization or team (text, number, select, date, checkbox) |
| **Description**   | Rich text (see [the editor](#the-editor))                                                |

**Recurring issues.** An issue can repeat daily, weekly, monthly or yearly; NEXUS then creates a new
copy on each occurrence date, and the history shows "created the issue from a recurring schedule".
Set it up with **Repeat** in the issue's properties: choose how often (every _n_ days, weeks, months
or years), the weekdays of a weekly rule or the day of the month of a monthly one (months without
that day use their last day), the start date and an optional end date. The dialog previews the
next dates; the property shows a summary such as "Every 2 weeks on Mon, Thu" and the date of the
next copy. **Stop repeating** removes the rule. The API field is `recurrence` on an issue.

### The issue page

Open an issue from any list, or go to `/<organization>/issue/ENG-42`.

- **Title**: select it to edit; Enter saves, Esc cancels.
- **Description**: edits save automatically ("Saving…", "Saved"). If someone else changed the
  description meanwhile, you can **Load their version** or **Keep mine**.
- **Properties** (right column, or **Show properties** on small screens): all fields above, plus
  **Created by**, **Created** and **Updated**.
- **Sub-issues**: shows progress ("2 of 5 done"); **Add sub-issue** or **Add existing issue**.
- **Relations**: **Add relation** with one of **Blocks**, **Blocked by**, **Related to**,
  **Duplicate of**, **Duplicated by**.
- **Attachments**: **Upload files**, or drop or paste files onto the section (see the
  [file limits](#limits)). The uploader or an admin can remove a file.
- **Watch** / **Watching**: follow the issue to get notified about comments, status changes and
  relation changes. You automatically watch issues you create, are assigned to or comment on.
- **Copy link to issue**, and the activity and comments feed (below).

Archived issues show "This issue is archived": they are read-only until you select
**Restore issue**.

### Issue actions

Right-click an issue, press Shift+F10 on it, or use the actions menu (**Issue actions**) to:

- **Open issue**; change **Status**, **Assignee**, **Priority**, **Labels**, **Project**,
  **Estimate**, **Due date**.
- **Duplicate**: creates a copy in the same team in the default status. Title, description,
  priority, assignee, labels, project, milestone, parent, estimate, dates and custom fields are
  copied; comments, relations and recurrence are not.
- **Move to team…**: the issue gets a new identifier in the target team, its status is mapped to a
  matching status there, and labels that exist only in the old team are removed.
- **Set parent issue…** / **Remove parent**.
- **Copy link**, **Copy ID**.
- **Archive** / **Restore**. Archived issues are hidden from lists unless you turn on **Include
  archived issues** in the filters.
- **Delete…**: permanently deletes the issue with its comments and history (owners, admins, team
  leads and the issue's creator).

### List, board and calendar

Issue pages show a toolbar with **Filter**, **Display** and (where available) **Save as view**.

- **List** groups issues (for example by status) with collapsible groups.
- **Board** shows one column per status. On a team board the columns are the team's statuses; on
  boards that mix teams (My issues, a project board) the columns are the five status types.
  Drag a card, or use the keyboard, to change its status. Reordering within a column needs a team
  (pick a team filter on mixed boards).
- **Calendar** (sidebar **Calendar**, or a project's **Calendar** tab) shows issues by due date in
  **Month** or **Week** view, filtered by **Team** and **Assignee**. Drag an issue to another day,
  or use the keyboard, to change its due date. A project calendar also shows the project's
  milestones.

**Filter** options: **Status**, **Status type**, **Assignee** (including **Me** and **Unassigned**),
**Creator**, **Priority**, **Labels**, **Project** (including **No project**), **Due on or after**,
**Due on or before**, **Include archived issues**, **Top-level issues only**, plus **Search by
title or ID**. **Clear filters** resets them.

**Display** options:

- **Layout**: **List** or **Board**.
- List: **Grouping** (No grouping, Status, Status type, Assignee, Priority, Project, Milestone,
  Label, Team), **Ordering** (Updated, Created, Priority, Due date, Manual order, Number) and
  **Direction**.
- Board: **Swimlanes** (by assignee, priority or project) and **Hide empty columns**.
- **Display properties**: which fields show on rows and cards.
- **Reset to default**.

Filters and display options are kept in the page address, so you can bookmark or share a
filtered page.

### Saved views

1. Set up filters and display options, then select **Save as view**.
2. Enter a **Name**. Optionally turn on **Share with everyone who can see the team** (on a team
   page) or **Share with the organization** (elsewhere).
3. Select **Save**. You are taken to the view's own page (`/views/…`).

A team's saved views are listed in the **Views** menu on its team pages. On a view page, changes to
filters are marked **Unsaved changes**; use **Save changes** or **Discard changes**. The owner can
**Rename**, **Delete view** and switch sharing; admins can also change shared views. Views saved
outside a team page (My issues, a project's Issues tab) are not listed in a menu: bookmark their
page. Guests cannot save views.

### Select and edit several issues

Select issues with their checkboxes, **X**, Shift+J/K, Ctrl/⌘-click or Shift-click, or **Ctrl/⌘ A**.
The bulk bar then offers **Status**, **Assignee**, **Priority**, **Labels** (add or remove a label),
**Project** and **Archive** for up to 100 issues at once. If some issues cannot be changed (for
example a label that does not exist in their team), NEXUS updates the others and lists the ones
that failed. Status, assignee, priority, label and board changes appear instantly and are rolled
back with a message if the server rejects them.

### Comments

Comments appear under issues and documents.

- Write in the **Leave a comment…** box; mention people with **@**; attach files; send with
  **Comment** or **Ctrl/⌘ Enter**.
- **Reply** to a comment to start a thread (replies are one level deep).
- **Add reaction** to react with an emoji; select a reaction to toggle yours.
- From **Comment actions** you can **Copy link**, **Edit** (your own comments) or **Delete…**.
  Deleting a comment that has replies leaves a "This comment was deleted." placeholder. Owners and
  admins can delete anyone's comment; this is recorded in the audit log.
- Viewers can read but not post. Comments on archived issues and pages are read-only.

### Activity history

The feed under an issue combines comments and history. Use **Show**: **All**, **Comments** or
**History**. History records every change (status, assignee, labels, dates, relations,
attachments, team moves, …) with who made it: a person, an **Automation**, **GitHub**, an
integration or an API key ("_name_ (API)"). Linked pull requests and pushed commits from the GitHub
integration also appear here.

### My issues

**My issues** (G then M) has two tabs: **Assigned** and **Created**. Both use the standard list and
board with filters and display options; issues are grouped by status type and include a **Team**
column.

---

## 5. Projects

Projects group issues from one or more teams around a goal and a target date.

### The projects page

**Projects** (G then P) lists every project you can see.

- Filter by name, **Status**, **Team** and **Lead**; **Sort by** **Last updated**, **Newest
  first** or **Name**; **Include archived**.
- **Layout**: **List** (grouped by status) or **Timeline**, which draws projects from start to
  target date with their milestones. Move with **Show earlier months** / **Show later months** /
  **Today**, or **Show as table** for an accessible table.

### Create a project

Select **New project** and fill in: icon, **Name**, **Color**, **Status**, **Lead**, **Start date**,
**Target date** (on or after the start date), **Teams**, **Members** and **Description**, then
**Create project**. Owners, admins and members can create projects.

### Project page

| Tab           | What it shows                                                                             |
| ------------- | ----------------------------------------------------------------------------------------- |
| **Overview**  | Description, properties, progress, milestones, dependencies and the latest update         |
| **Roadmap**   | Milestones on a timeline, with the project span; unscheduled milestones listed separately |
| **Issues**    | The project's issues (list or board, filters, **New issue**, **Save as view**)            |
| **Board**     | The project's issues as a board                                                           |
| **Calendar**  | The project's issues by due date, plus milestones                                         |
| **Activity**  | Everything that happened to the project and its issues, milestones and pages, by day      |
| **Documents** | The pages linked to the project: **New page**, **Link existing page**, **Unlink**         |
| **Analytics** | Charts for the last 4, 8, 12 or 26 weeks                                                  |
| **Updates**   | Status updates and project health                                                         |

**Overview**

- **Status**: Planned, In progress, Paused, Completed or Canceled.
- **Health**: On track, At risk or Off track. Health is set by the newest project update ("No
  update yet" before the first one).
- **Lead**, **Members** (**Add member**), **Teams** (**Add team**, unlink a team), **Start date**,
  **Target date**.
- **Progress**: percentage of completed issues, with a count per status. Canceled issues are not
  counted.
- **Description** saves automatically.

**Milestones** (on the Overview tab): type a name and select **Add**. For each milestone you can
**Rename**, set a **Target date**, **Mark as completed** / **Reopen**, **Delete milestone** (its
issues are kept) and reorder by dragging the handle, with **Move up** / **Move down**, or with
Alt+arrow keys. Each milestone shows how many of its issues are done. Assign issues to a milestone
with the issue's **Milestone** field.

**Roadmap**: drag a milestone to a new date, or focus it and use the keyboard (see
[shortcuts](#keyboard-shortcuts)). **Show as table** lists milestones by target date.

**Dependencies** (on the Overview tab): **Blocked by** lists projects this one depends on; add one
with **Add a project this one depends on**. **Blocking** lists projects that depend on this one
(edit those from the depending project). A project cannot depend on itself, and dependencies that
would form a cycle are refused.

**Updates**: **Post an update**, choose how the project is going (On track / At risk / Off track),
write the update and select **Post update**. Project leads and members are notified. You can edit
your own updates; the author, owners, admins and the project's lead or creator can delete them.
Every update has its own comments (replies, reactions, mentions), updated live; people who can
comment on the project (not viewers, and guests only as project members) can join in. Comments of
an archived project are read-only.

**Documents**: the pages linked to the project that you can read, most recently updated first.
**New page** creates a page in a space you choose (among those where you can create pages), links
it and opens it; **Link existing page** searches your pages and links the ones you pick (a page
linked to another project moves to this one); **Unlink** removes the link without touching the
page. Archived projects are read-only.

**Analytics**: **Scope and progress** (issues in scope and completed per week), **Created vs
completed**, and breakdowns **Issues by status**, **Issues by assignee** and **Issues by priority**.
Every chart has **Show table**.

### Archive or delete a project

From **Project actions** (next to the project name): **Copy link**, **Archive** / **Restore**, and
**Delete project…**. Archived projects are read-only. Deleting requires typing the project name;
milestones and updates are deleted, but issues are kept and detached from the project.

---

## 6. Documents

Documents live in **spaces**. Open **Documents** (G then D) to see your **Favorites**, **Recently
viewed** pages and all spaces.

### Spaces

- **New space**: give it an icon, **Name**, **Description** and **Visibility**: **Public**
  (everyone in the organization can find, read and join it) or **Private** (only members you add can
  see it). The creator becomes its admin.
- **Join** / **Leave** public spaces from the Documents home.
- A space page has the tabs **Pages**, **Trash** and (for space admins) **Settings**, where you edit
  details, manage **Members** (role **Admin** or **Member**) and **Archive space**. An archived
  space is read-only and hidden from the sidebar until it is unarchived.

### Pages and the page tree

- Create a page with **New page** on the space page, the "New page in _space_" button in the
  sidebar, or **Add a sub-page** on a page in the tree.
- Pages can be nested inside other pages. Drag a page in the tree above, below or onto another
  page, or use Alt+Shift+arrow keys.
- Page actions (from the tree menu or **Page actions** on the page): **Add to favorites**, **Copy
  link**, **Duplicate** (copies the page without its sub-pages), **Move to…** (choose a space and a
  location), **Move to trash**, **Delete permanently**.
- Each page shows its sub-pages at the bottom and, on wide screens, an **On this page** table of
  contents.

### The editor

Type **/** to insert a block:

| Block           | Description                   |
| --------------- | ----------------------------- |
| Text            | Plain paragraph               |
| Heading 1, 2, 3 | Section headings              |
| Bulleted list   | Simple bulleted list          |
| Numbered list   | List with numbering           |
| To-do list      | Tasks with checkboxes         |
| Quote           | A quotation                   |
| Code block      | Monospaced code snippet       |
| Table           | 3 × 3 table with a header row |
| Divider         | Horizontal separator          |

Select text to show the formatting toolbar: **Bold**, **Italic**, **Underline**, **Strikethrough**,
**Inline code**, **Highlight** and **Link** (only http(s) and mailto links are allowed). Type **@**
to mention a person; they are notified. The slash menu is available in documents and in issue and
project descriptions; comments, chat and the quick-create dialog use a compact editor without
headings and tables. Chat messages are stored as plain text with Markdown-style formatting, so the
chat composer offers no **Underline** or **Highlight**.

### Editing together

Several people can edit a page at once. You see their cursors with their names, and the page
header shows how many other people are on the page. The save status reads **Saved**, **Saving…**,
**Connecting…** or **Offline — changes will sync**. If you can read but not edit a page, it shows
**Read only**.

### Version history

Open **Version history** from the page header. NEXUS saves a version automatically while people
edit (at most every 10 minutes); **Save current version** adds one on demand. Select a version to
preview it and **Restore this version** to replace the page content for everyone. The current
content is kept as a version, so a restore can be undone.

### Comments, favorites and recent pages

- Comments appear at the bottom of every page (see [Comments](#comments)); people who can edit the
  page can comment.
- Star a page with **Add to favorites**. Favorites appear in the sidebar and on the Documents home.
- **Recently viewed** on the Documents home lists pages you opened.

### Trash

**Move to trash** removes a page and its sub-pages from the tree (when you do it from the tree, the
confirmation offers **Undo**). The space's **Trash** tab lists trashed pages with **Restore** and
**Delete permanently**. Trashed pages are read-only and stay in the trash until restored or
deleted.

### Linking pages to projects

A page can be linked to one project. The **Project** button under the page title links the page,
moves it to another project or (**No project**) unlinks it; the arrow next to it opens the
project. The project's **Documents** tab lists its linked pages and can create or link pages too.
Through the API, set `projectId` when creating or updating a page.

---

## 7. Databases

A database is a table of rows with typed properties, stored as a page in a space.

- **Create**: on a space page, select **New database**.
- **Properties**: **Add property** and choose a type. A column header menu lets you edit, sort,
  filter by, hide, move or delete the property. Changing a type converts existing values; values
  that cannot be converted are cleared. The title property cannot be deleted.

| Type         | Notes                                               |
| ------------ | --------------------------------------------------- |
| Text         |                                                     |
| Number       | Format: Number, Percent or Currency (3-letter code) |
| Select       | One option; options have names and colors           |
| Multi-select | Several options                                     |
| Date         | YYYY-MM-DD                                          |
| Checkbox     |                                                     |
| Person       | A member of the organization                        |
| URL          | http(s) links                                       |

- **Views**: each database has one or more views, shown as tabs. **Add a view** creates a
  **Table** or **Board** view; view options let you rename, reorder (**Move left** / **Move right**)
  or delete it (a database keeps at least one view).
- **Filter**: add conditions per property (is, is not, contains, starts with, before, after, is
  any of, has all of, is empty, …) and choose whether rows must match **all filters** or **any
  filter**.
- **Sort**: one or more sorts, ascending or descending.
- **Properties**: show or hide properties in the current view (also **Hide in this view** in a
  column header).
- **Board views** group cards by a select, multi-select, checkbox or person property (**Group
  by**). Drag a card, or use its **Move to** menu, to change the value; **New row in _group_** adds
  a card.
- **Rows**: **New row** adds one; edit cells inline (keyboard in
  [shortcuts](#keyboard-shortcuts)); **Open** a row to edit all properties, **Archive** it or
  **Delete row**.

People who can edit pages in the space can edit the database and its saved views.

---

## 8. Chat

### Channels and direct messages

- **Browse channels** (from **Add channels** in the sidebar or the command palette) lists public
  channels you have not joined; **Join** or **View** them. Guests only see channels they were added
  to.
- **Create a channel**: **Name** (lowercase letters, digits, dashes and underscores, unique),
  **Visibility** (**Public** — anyone in the organization can find and join; **Private** — only
  invited people can see it), **Topic**, **Description** and optionally people to add. You become
  its channel admin.
- **New message** starts a direct message with one person or a group conversation with up to 8
  other people. Starting a conversation that already exists reopens it.
- Members and viewers can read a public channel before joining it (**Join channel** appears in place
  of the composer); you must join to post.

### Messages

- Write in the composer and press Enter to send. Formatting: bold, italic, strikethrough, inline
  code, links, quotes, lists, to-do items and code blocks. Mention people with **@**. Messages can
  have up to 8,000 characters.
- **Attach files** with the paperclip button or by dropping files onto the composer.
- Hover or focus a message for its actions: quick reactions, **Add reaction**, **Reply in
  thread**, and under **More actions**: **Edit message** (your own), **Delete message**, **Pin to
  channel** / **Unpin from channel**, **Copy link**.
- Deleted messages leave "This message was deleted."; replies in their thread stay. Channel admins,
  owners and admins can delete other people's messages.

### Threads

**Reply in thread** opens the thread panel next to the conversation. The original message shows
the number of replies and when the last one was posted. People who started or took part in a
thread are notified of new replies.

### Pins, search and channel details

- The channel header shows the number of pinned messages; open it for the **Pinned messages** list
  and **Jump to message**.
- **Search messages** searches **This conversation** or **All conversations**.
- **Channel details** has three tabs. **About** shows the name, topic and description; channel
  admins (and owners and admins) can change them. **Members** lists the people in the channel and
  who is a channel admin; **Add people** and removing people depend on the same rights.
  **Settings** has **Mute this conversation** (muted conversations are not shown in bold, but
  mentions still count), **Leave channel**, and for channel admins **Archive channel** /
  **Unarchive channel**. Archived channels are read-only.

### Unread messages

Channels with unread messages are shown in bold with unread and mention counts. Inside a
conversation a **New** marker shows where unread messages start, with **Jump** and **Jump to
latest** buttons. **Mark all as read** (in the **Add channels** menu) clears everything. Typing
indicators and online status (Online, Away, Offline) appear while people are active.

---

## 9. Inbox and notifications

### Notification types

| Type                | You are notified when…                                       |
| ------------------- | ------------------------------------------------------------ |
| **Assignments**     | An issue is assigned to you                                  |
| **Mentions**        | Someone @mentions you in a comment, message or document      |
| **Comments**        | Someone comments on an issue you watch                       |
| **Project updates** | An update is posted on a project you lead or are a member of |
| **Invitations**     | Someone joins the organization from your invitation          |
| **Status changes**  | An issue you watch changes status                            |
| **Dependencies**    | Relations of an issue you watch change                       |
| **Thread replies**  | Someone replies in a chat thread you started or took part in |
| **Automations**     | An automation rule notifies you                              |

You are never notified about your own actions, and a mention replaces the regular comment or thread
notification for the same message.

### Using the inbox

Open **Inbox** (G then I). The sidebar and the browser tab show the number of unread
notifications.

- **Show**: **All**, **Unread** or **Archived**. **Type** filters by notification type. **Group by
  item** collects notifications about the same issue, project, document or thread.
- Select a notification to see its details on wide screens (with **Open** to go to the item), or to
  go straight to the item on small screens. Opening marks it read.
- **Mark as read** / **Mark as unread**, **Archive** (archiving also marks it read) and **Move to
  inbox** work on one or several selected notifications. **Mark all read** clears the inbox.
- Keyboard shortcuts are listed in [Keyboard shortcuts](#keyboard-shortcuts).

### Email notifications and digests

Configure them per organization under **Settings → Notifications**.

- **Email delivery**:
  - **Instant** (default): mentions and assignments are emailed right away; other notifications
    are not emailed.
  - **Daily digest**: one email a day summarizing unread notifications, sent at the hour you choose
    in **Send the digest at** (in your profile time zone; 9:00 by default).
  - **Off**: never send notification emails.
- **Notification types**: a table with **In-app** and **Email** switches per type. Turning in-app
  off for a type means no notification is created at all, so it cannot be emailed either.
- Save your changes or **Discard changes**.

Archived notifications are deleted 90 days after they were created, and all notifications after
365 days.

---

## 10. Dashboards

**Dashboards** (G then B) starts with an **Overview** of **Open issues**, **Due this week**,
**Overdue** and **Completed in 7 days**, for **All issues** or **Assigned to me**, followed by your
own dashboards and those shared with the organization.

### Create and share

1. Select **New dashboard**, enter a **Name** and optionally turn on **Share with the
   organization** (members and viewers can then view it; only you and admins can change it).
2. The new dashboard opens in layout editing mode, ready for widgets. Later, select **Edit
   layout** to change it.

Rename or delete a dashboard from its actions menu on the dashboards page. Guests cannot create
dashboards or see shared ones.

### Widgets

| Widget               | Options                                                                                                                                        |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Issue count**      | Team, project, assignee; **Break down by** state, state type, assignee, priority, team, label or project; **Display** as Number, Bars or Donut |
| **Throughput**       | Issues created vs completed per week, for the last 4, 8, 12, 26 or 52 weeks; team                                                              |
| **Project progress** | Up to 20 projects                                                                                                                              |
| **My issues**        | Your open assigned issues; number of items shown                                                                                               |
| **Recent activity**  | Latest activity you can see; team, project and number of items shown                                                                           |

Every widget can have an optional **Title**. Charts have **Show table**.

### Edit the layout

1. Select **Edit layout**.
2. **Add widget**, then move and resize widgets by dragging their handles or with the keyboard
   (arrow keys move, Shift+arrow keys resize). Use **Configure** to change a widget's settings and
   **Remove** to delete it. The grid has 12 columns and a dashboard holds at most 30 widgets.
3. Select **Save layout** (or **Cancel**). If someone else saved the dashboard in the meantime, the
   latest version is loaded and you redo your changes.

---

## 11. Automations

Automations are rules that react to issue activity: **When** something happens and the conditions
match, **Then** the actions run. Open **Automations** in the sidebar. Owners, admins and members
can see rules; guests and viewers cannot. For the full reference, see
[docs/automations.md](automations.md).

### Scope

- **All teams (org-wide)**: sees every team's issues. Managed by owners and admins.
- **Team _name_**: sees only that team's issues and can set its statuses. Managed by owners, admins
  and the team's leads.

The scope is fixed once the rule exists. Rules of an archived team are read-only but can be
deleted.

### Build a rule

1. Select **New automation**, or start from an example under **Start from an example** (**Notify
   watchers when done**, **Assign urgent issues to the team lead**, **Move labelled issues to a
   project**).
2. **Details**: **Name**, optional **Description**, and **Enable the rule when it is saved**.
3. **When** — the trigger: **An issue is created**, **An issue is updated** or **A comment is added
   to an issue**.
4. **If** — optional conditions on **Status**, **Status category**, **Priority**, **Assignee**,
   **Labels**, **Project**, **Team**, **Estimate** or **Title**, with operators such as **is**,
   **is any of**, **contains**, **changed**, **changed to**, **changed from** and **is empty**.
   Choose whether **All conditions** or **Any condition** must match. Without conditions the rule
   runs for every event of its trigger.
5. **Then** — one or more actions, run in order: **Notify watchers**, **Notify people**, **Assign**
   (the team lead, the issue's creator, a specific person, or nobody), **Set priority**, **Set
   status** (team rules only), **Add label**, **Remove label**, **Move to project**, **Add
   comment** (plain text, posted without a human author). If one action fails, the earlier ones
   are undone.
6. Check the **Summary** sentence and select **Create automation**.

### Test, history and failures

- **Test** tab — **Dry run**: enter an issue identifier (for example `ENG-42`) and, for "updated"
  rules, the values before the change. NEXUS shows whether the rule **Would run**, how each
  condition matched, and what each action would do. Nothing is saved and no notifications are sent.
- **Run history** tab: each run with its status (**Succeeded**, **Failed**, **Skipped**), reason
  and per-action results. Runs are kept for 30 days; use **Refresh** to see new ones.
- Turn rules on and off with the switch in the list. A rule that fails 5 times in a row is
  disabled automatically; fix the cause and enable it again.

### Automation limits

At most 200 rules per organization, 20 conditions and 10 actions per rule, and 60 runs per rule
per minute. Automations that trigger each other stop after 3 levels, and a rule never runs twice in
one chain of changes.

---

## 12. Administration and settings

Open **Settings** (G then S). The **My account** group contains **My account** and
**Notifications**; the **Organization** group contains the rest. Sections you cannot change are
shown read-only, and **Webhooks**, **Integrations** and **Audit log** are only listed for owners
and admins (**API keys** for owners, admins and members).

### Organization (General)

Owners and admins can change:

- **Organization name**, **URL slug** and **Icon (emoji)**.
- **Invitation validity (days)**: 1–30, default 7.
- **Allowed email domains (comma separated)**: when set, invitations can only be sent to addresses
  in these domains.
- **Members can invite people**: lets members send invitations (not for the Admin role).

### Members and invitations

- **Members** lists everyone with their role and join date. Owners and admins change roles with the
  role menu and **Remove from organization**. Admins can manage members, guests and viewers but not
  other admins. Use **Leave organization** on your own row to leave (the owner must transfer
  ownership first).
- **Invite people** (on **Members** or **Invitations**): enter an **Email** and choose a **Role**
  (Admin, Member, Guest or Viewer). The dialog explains each role.
- **Invitations** lists pending and expired invitations with their role, who sent them and when
  they expire; **Resend** sends a new link and extends the expiry, **Revoke** cancels it. Guests
  and viewers cannot see this page.

### Teams, labels, templates and custom fields

**Settings → Teams** lists teams (**Show archived teams**). **Create team** asks for **Team name**,
**Key**, **Description**, **Icon** (emoji), **Color** and **Visibility** (**Public**: everyone
except guests can see and join it; **Private**: only team members and organization admins can see
it). The creator becomes the team lead.

Open a team to manage it (owners, admins and team leads):

| Tab               | What you can do                                                                                                                                                                                     |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **General**       | Edit the team. Changing the key renames every issue identifier of the team. **Archive team** makes it read-only and hides it from pickers; **Unarchive team** restores it. Teams cannot be deleted. |
| **Members**       | **Add member**, set the **Team role** (Lead or Member), remove members; **Join team** / **Leave team**                                                                                              |
| **Workflow**      | Edit statuses (below)                                                                                                                                                                               |
| **Labels**        | Labels only this team uses, in addition to the organization-wide labels                                                                                                                             |
| **Templates**     | Issue templates: **Template name**, **Issue title**, **Issue description** and default priority, status, assignee, project, estimate and labels                                                     |
| **Custom fields** | Fields shown only on this team's issues                                                                                                                                                             |

**Workflow editor**: statuses are grouped by category (Backlog, Unstarted, Started, Completed,
Canceled). **Add state** with a **Name**, **Category** and **Color**; reorder within a category by
dragging the handle, with the arrow buttons or the keyboard; mark one backlog or unstarted state
as the default for new issues. Deleting a state that is in use asks where to move its issues.
A workflow needs at least one backlog or unstarted state, one started, one completed and one
canceled state, at most 40 states, and unique names of up to 40 characters.

**Settings → Labels**: organization-wide labels, available in every team. Members can create them;
owners and admins edit, **Archive** (hidden from pickers, kept on existing issues), restore or
delete them (deleting removes the label from every issue).

**Settings → Custom fields**: organization-wide issue fields (owners and admins). Types are
**Text**, **Number**, **Select** (with ordered, colored options), **Date** and **Checkbox**. The
type cannot be changed after creation. Deleting a field (type its name to confirm) deletes all its
values.

### API keys

**Settings → API keys** (owners, admins and members). An API key acts as the person who created
it, limited to the selected scopes:

| Scope              | Allows                                                                            |
| ------------------ | --------------------------------------------------------------------------------- |
| **Read**           | Read everything the creator can see                                               |
| **Issues**         | Create and edit issues and comments                                               |
| **Projects**       | Create and edit projects and dashboards                                           |
| **Documents**      | Create and edit documents and spaces                                              |
| **Chat**           | Send and edit chat messages                                                       |
| **Teams**          | Manage teams, labels and templates                                                |
| **Administration** | Members, webhooks, audit log and other administration (only effective for admins) |

1. Select **Create API key**, enter a **Name**, choose **Scopes** and an **Expiration** (**No
   expiration**, 7, 30, 90 or 365 days, or **Custom date…**).
2. Copy the key immediately: it is shown only once.
3. Send it as `Authorization: Bearer <key>`.

The list shows each key's status (Active, Expired, Revoked), creation date and last use. You can
**Rename** or **Revoke** your keys; admins see every key (**Only my keys** filters) and can revoke
any of them.

### Webhooks

**Settings → Webhooks** (owners and admins) sends signed HTTP POST requests to your systems when
things change.

1. **Add endpoint**: an **Endpoint URL** (HTTPS; private and internal addresses are rejected), a
   **Description** and the **Events**: **All events (including future event types)** or selected
   events in the groups Issues, Comments, Projects, Documents, Messages, Members, Invitations and
   Teams.
2. Copy the **Signing secret** shown once. Each request carries a `Nexus-Signature` header
   (`t=<timestamp>,v1=<HMAC-SHA256 of "timestamp.body">`) and a `Nexus-Event-Id` header for
   deduplication.
3. On the endpoint page: **Send test event**, **Rotate signing secret** (the old secret stops
   working immediately), enable or disable, and **Delete endpoint**.

**Deliveries** lists each delivery with its status (**Pending**, **Retrying**, **Succeeded**,
**Failed**, **Gave up**); open one to see the request, the response and every attempt, or
**Redeliver now**. Failed deliveries are retried after about 30 seconds, 2 minutes, 10 minutes,
1 hour, 6 hours and 12 hours (7 attempts in total). An endpoint is disabled automatically after 20
failed delivery attempts in a row — every attempt counts (automatic retries, **Redeliver now** and
test events), so three deliveries that use up their retries are enough. Any successful attempt
resets the count, and so does enabling the endpoint again.

### Integrations

**Settings → Integrations** (owners and admins). Select **Connect** on a provider, then
**Configure**, enable or disable, rotate credentials, check **Recent events** or delete it.
Credentials are write-only: secrets are shown once and never again.

| Integration         | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **GitHub**          | Links pull requests and commits to issues when their title, branch name or commit message contains an identifier such as `ENG-42`; with **Complete linked issues when the pull request merges**, merged pull requests move the issues to their team's first completed status. Limit it to some **Repositories** (one `owner/repository` per line) and **Teams**. In GitHub, add a webhook with the shown payload URL, content type `application/json` and the secret. |
| **Slack**           | Posts selected events to a Slack channel through an incoming webhook URL, optionally only for some teams.                                                                                                                                                                                                                                                                                                                                                             |
| **Email**           | Turns emails into issues in the chosen team: your email provider posts messages to the inbound URL with the inbound token. Only emails from organization members who may create issues in that team are accepted.                                                                                                                                                                                                                                                     |
| **Generic webhook** | Posts selected events as signed JSON to any URL.                                                                                                                                                                                                                                                                                                                                                                                                                      |

### Audit log

**Settings → Audit log** (owners and admins) lists security-relevant activity: sign-ins, member and
invitation changes, team, API key, webhook, integration and automation changes, moderation, and
more. Filter by **Area**, **Action**, **Actor**, **From** and **To**; expand an entry for the IP
address, user agent and request ID. Times are shown in your profile time zone. Audit entries
cannot be edited or deleted.

### Your account

**Settings → My account**:

- **Profile**: **Name**, **Avatar URL**, **Language**, **Theme** and **Time zone**.
- **Change email**: enter the **New email address** (and your **Current password** if you have one);
  confirm with the link sent to the new address (valid for 24 hours).
- **Change password**: **Current password**, **New password**, and optionally **Sign out of other
  devices**. Only shown for accounts that have a password.
- **Devices & sessions**: every signed-in device with its last activity. **Sign out** one device,
  **Sign out of all other devices**, or **Sign out of all devices**. Signing in on more than 50
  devices signs out the least recently used one.

Everyone has a profile page (`/people/<id>`, linked from names in comments, chat, activity and
search results) showing their role, teams, open assigned issues and recent activity.

### Danger zone

Only the owner sees **Settings → General → Danger zone**:

- **Transfer ownership**: choose an admin or member as **New owner** and confirm with your
  password. You become an admin.
- **Delete organization**: type the organization's URL slug to confirm. Everyone loses access
  immediately, and the data is permanently deleted after 30 days. The app has no option to undo a
  deletion.

---

## 13. Limits, data retention and accessibility

### Limits

| Item                                                   | Limit                                                                                      |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Teams per organization                                 | 500                                                                                        |
| Labels per organization (all teams, archived included) | 2,000                                                                                      |
| Document spaces per organization                       | 1,000                                                                                      |
| Custom fields per organization                         | 200                                                                                        |
| Issue templates per team                               | 100                                                                                        |
| Milestones per project                                 | 200                                                                                        |
| Pending invitations per organization                   | 500                                                                                        |
| Organizations per person                               | 100                                                                                        |
| Signed-in devices per person                           | 50 (the least recently used is signed out)                                                 |
| Workflow states per team                               | 40                                                                                         |
| Labels per issue                                       | 20                                                                                         |
| Issues per bulk edit                                   | 100                                                                                        |
| Issue title                                            | 255 characters                                                                             |
| Comment                                                | 20,000 characters                                                                          |
| Chat message                                           | 8,000 characters                                                                           |
| Group conversation                                     | 8 people besides you                                                                       |
| Search text                                            | 200 characters                                                                             |
| File attachment                                        | 25 MB; PNG, JPG, GIF, WebP, PDF, TXT, Markdown, CSV, JSON, ZIP, DOCX, XLSX, PPTX, MP4, MOV |
| Database properties / select options                   | 64 per database / 200 per property                                                         |
| Dashboard widgets                                      | 30 per dashboard                                                                           |
| Automation rules                                       | 200 per organization                                                                       |

When a limit is reached, the action is refused with an explanation.

### Data retention

| Data                                   | Kept for                                                                     |
| -------------------------------------- | ---------------------------------------------------------------------------- |
| Archived notifications                 | 90 days after they were created                                              |
| All notifications                      | 365 days                                                                     |
| Automatic document versions (autosave) | 90 days; saved and restored versions and each page's latest version are kept |
| Automation run history                 | 30 days                                                                      |
| Webhook deliveries and their attempts  | 30 days                                                                      |
| Integration event log                  | 30 days                                                                      |
| Recent searches                        | The 10 most recent per person and organization                               |
| Expired invitations                    | Revoked 30 days after they expire                                            |
| Deleted organizations                  | Permanently purged 30 days after deletion                                    |

Issues, projects, pages (including trashed and archived ones), chat messages, activity history and
the audit log are kept until someone deletes them or the organization is purged.

### Accessibility

- **Keyboard only**: the app is built to be used without a mouse. Lists, boards, calendars, trees,
  tables, roadmaps and dashboard layouts have keyboard alternatives to drag and drop (see
  [Keyboard shortcuts](#keyboard-shortcuts)). A **Skip to main content** link is the first item on
  every page, and focus is always visible.
- **Screen readers**: pages have landmarks and one main heading; icon-only buttons have labels;
  moves on boards, calendars and roadmaps are announced; charts and timelines offer **Show table** /
  **Show as table** alternatives.
- **Not only color**: statuses and priorities differ by icon shape and text, not only by color.
- **Reduced motion**: animations are turned off when your system asks for reduced motion.
- **Small screens**: layouts work down to 320 px wide; the sidebar becomes a menu.
- **Dark mode** and **Turkish** are available for everyone (see
  [Theme, language and time zone](#theme-language-and-time-zone)).

---

## 14. API access

The web app is built on the same REST API that you can use from scripts and other tools, with the
same permissions.

- **REST API** under `/api/v1`. The OpenAPI description is served at `/api/v1/openapi.json`; a
  snapshot is in [docs/api/openapi.json](api/openapi.json).
- **GraphQL API** at `POST /graphql`, for reads across related objects plus issue, comment and
  notification mutations. See [docs/api/graphql.md](api/graphql.md) and the schema in
  [docs/api/schema.graphql](api/schema.graphql).
- **Authentication**: create an [API key](#api-keys) and send `Authorization: Bearer nxk_…`. A key
  works only in its organization, acts as its creator and is limited to its scopes.
- **Automations API**: see [docs/automations.md](automations.md).
- **Webhooks** and **integrations** push events to your systems (see
  [Webhooks](#webhooks) and [Integrations](#integrations)).
