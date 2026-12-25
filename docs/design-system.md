# Design system

How WADL Tab looks, and the rules for keeping it that way. The source is the "Team info" frame in the [WADL Team Info Figma file](https://www.figma.com/design/katOENwOJFQ8fauTbU2aV3?node-id=5-119). Every page should look like it belongs next to that one.

Colours live in two places that must match: `src/lib/theme.ts` (Ant Design) and `src/app/globals.css` (Tailwind classes).

## Colours

| Name | Hex | Tailwind | Use |
|------|-----|----------|-----|
| Ink | `#1F1D14` | `foreground` | Text, solid buttons, selection bar |
| White | `#FFFFFF` | `background` | Cards, sidebar, title bar |
| Page grey | `#F6F6F7` | `page`, `muted` | Behind the cards, table headers |
| Field grey | `#FAFAFA` | `surface` | Inside form fields, table row hover |
| Mid grey | `#ECECEE` | `subtle` | Neutral labels, button hover |
| Line | `#E5E5E5` | `border` | Lines between rows |
| Muted text | `#696969` | `muted-foreground` | Labels and secondary text |
| Yellow | `#FFEA47` | `primary` | Main button |
| Yellow tint | `#FFF6BF` | `accent` | Current page, ticked row |
| Gold | `#C17E00` | `gold` | Bar beside the current page |
| Purple | `#6D28D9` | `link` | Links |
| Purple tint | `#F4EFFE` | `link-tint` | Behind contact details |

Status colours, always shown with a word:

| Meaning | Text | Background | Tailwind |
|---------|------|------------|----------|
| Good, win | `#237804` | `#F6FDF1` | `success`, `success-tint` |
| Needs attention | `#874D00` | `#FFF7E0` | `warning`, `warning-tint` |
| Problem, loss | `#CF1322` | `#FFF1F0` | `destructive`, `destructive-tint` |
| Waiting | `#696969` | `#F5F5F5` | |

Text must reach 4.5:1 against its background. Yellow is only ever a fill with ink on top, never text.

## Type

IBM Plex Sans for content. Roboto for the sidebar and buttons (`font-ui`).

- Page title: 20px bold
- Card title: 15 or 16px semibold
- Text: 14px
- Label above a value: 12px muted text

Use sentence case. No all-caps labels or wide letter spacing.

## Layout

- Content sits in white cards on page grey, with 16px padding and 12 to 16px between cards.
- Cards have 8px corners and no border or shadow.
- Lines are only for separating rows inside a card. Fields have a light grey outline.
- The title bar shows where you are. Add `<PageCrumb label="…" />` to a page about one record.

## Buttons

There are three, all with 8px corners (6px when small):

| Look | Code | Use |
|------|------|-----|
| Yellow with black text | `type="primary"` | The main action. One per screen or dialog. |
| White with a light grey outline | default | Everything else |
| Black with white text | `color="default" variant="solid"` | Confirming a delete, actions on the selection bar |

No red, grey or text-only buttons. Icon-only buttons in table rows have no outline and need a label naming the record, such as "Delete Aquinas 1". Always ask for confirmation before deleting.

## Tables

Use `EntityDataTable` for lists people work with, and `StaticTable` for read-only ones. Both bring their own white card; pass `bare` to `StaticTable` when it is already inside one.

- Grey header with semibold black labels, white rows, a line under each row.
- The record's name comes first and links to its page.
- Statuses use `StatusTag`, divisions use `DivisionChip`.
- Row actions sit at the right edge: a pencil to edit, a bin to delete. Build them with `actionsColumn`, `EditIconButton` and `<DeleteButton iconOnly>`.
- Names in a table that are not the main link use the `plain-link` class, which has a dotted underline.

## Writing

- Say what the thing is or does. Leave out welcome lines and descriptions that repeat the title.
- Join details with commas or put them in columns. A dash on its own is fine for an empty cell.
- An empty list gets one plain sentence, with no illustration.
- Show a figure only if someone uses it.
- Icons are for actions and navigation, not decoration.
