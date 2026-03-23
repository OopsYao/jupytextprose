# Jupytext Outline

A VS Code extension that displays markdown hierarchical tree in the Outline view for Jupytext `.py` files, instead of the default Python functions/classes.

## How It Works

### What the Outline Looks Like

Given a Jupytext file like:

```python
# %% [markdown]
# Main Title
## Section One
### Subsection A
### Subsection B
## Section Two

# %% code
x = 1

# %% [markdown]
## Another Section
```

The Outline view displays:

```
▼ # Main Title
    ▼ ## Section One
        ▼ ### Subsection A
        ▼ ### Subsection B
    ▼ ## Section Two
▼ ## Another Section
```

This matches exactly what you'd see when opening a real `.md` file, with full expand/collapse functionality.

### How The Outline Is Generated

The extension uses VS Code's `DocumentSymbolProvider` API.

When a Python file is opened, `activate()` registers a provider with:

```ts
vscode.languages.registerDocumentSymbolProvider(
  { scheme: 'file', language: 'python', pattern: '**/*.py' },
  provider,
  { label: 'Jupytext Outline' }
)
```

When VS Code wants to render the Outline view, it calls `provideDocumentSymbols(document, token)`.
That method does three steps:

1. Detect whether the file is a Jupytext file by checking for `# %%` in the first 2000 characters.
2. Extract markdown headings from markdown cells.
3. Return a hierarchical `vscode.DocumentSymbol[]` tree.

### Regexes Used

The extension identifies markdown cells with:

```ts
/^#\s*%%\s*(?:\[markdown\]|markdown)\s*$/i
```

This matches cell markers such as:

```python
# %% [markdown]
# %% markdown
```

Inside a markdown cell, headings are detected with:

```ts
/^(#{1,6})\s+(.+?)\s*$/
```

That regex is applied in two ways:

- Direct markdown heading lines, such as `## Section`
- Jupytext-commented markdown heading lines, such as `# ## Section`

Non-heading lines are ignored, so paragraphs are not included in the Outline.

### How The Tree Is Built

For every detected heading, the extension stores:

- `level`: heading depth from `#` to `######`
- `name`: heading text
- `line`: line where the heading starts
- `endLine`: last line belonging to that section

`endLine` is computed by scanning forward until the next heading of the same or higher level.

The hierarchy is then built with a stack:

- A level 1 heading becomes a root symbol
- A level 2 heading becomes a child of the nearest previous level 1 heading
- A level 3 heading becomes a child of the nearest previous level 2 heading
- And so on

Each node becomes a `new vscode.DocumentSymbol(...)` with:

- `vscode.SymbolKind.String`
- A `range` covering the whole section
- A `selectionRange` on the heading line itself
- Nested `children` for subheadings

### How It Appears In Outline View

The Outline view is driven directly by the `DocumentSymbol[]` returned from `provideDocumentSymbols(...)`.

That means the data flow is:

```text
Jupytext .py file
  -> detect markdown cells with regex
  -> detect headings with regex
  -> convert headings into DocumentSymbol tree
  -> return DocumentSymbol[] from DocumentSymbolProvider
  -> VS Code renders that tree in Outline view
```

Because the provider returns nested `DocumentSymbol` objects, VS Code shows them as expandable/collapsible items in the Outline panel.

### Key Design Decisions

- **No cell wrappers**: Outline shows plain headers, not grouped by cells
- **Unified hierarchy**: All headers across all markdown cells are treated as one document
- **Matches markdown behavior**: Outline is identical to what VS Code shows for `.md` files
- **Expand/collapse**: Each header is initialized with `children = []` to enable the tree structure

## Workflow

1. User opens a `.py` file in VS Code
2. Extension activates (triggered by `onLanguage:python`)
3. Extension checks if file contains `# %%` markers
4. If Jupytext file:
   - Parse markdown cells using the markdown-cell regex
   - Extract only markdown headings using the heading regex
   - For each heading, calculate its range (line to next heading)
   - Build hierarchical `DocumentSymbol` tree
   - Return `DocumentSymbol[]` to VS Code Outline view
5. If not Jupytext: return `undefined` (Python default outline shown)

## Installation

### From .vsix file
```bash
code --install-extension jupytext-outline.vsix
```

### Development
```bash
npm install
npm run compile
# Press F5 in VS Code to debug
```

### Build .vsix
```bash
npm run package
```

## Requirements

- VS Code 1.75.0+
- Python files using Jupytext percent format with `# %%` cell markers
- Markdown cells marked with `# %% [markdown]` or `# %% markdown`

## Extension Points

- **Activation Event**: `onLanguage:python`
- **Provider**: `DocumentSymbolProvider` with custom label
- **No contribution points needed**: Provider registered programmatically

## License

MIT
