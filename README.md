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

### How VS Code Uses It

The extension uses VS Code's `DocumentSymbolProvider` API.

When a Python file is opened, `activate()` registers a provider with:

```ts
vscode.languages.registerDocumentSymbolProvider(
  { scheme: 'file', language: 'python', pattern: '**/*.py' },
  provider,
  { label: 'Jupytext Outline' }
)
```

When VS Code needs document symbols, it calls `provideDocumentSymbols(document, token)`.
This extension then:

1. Detects whether the file is a Jupytext file by checking for `# %%` in the first 2000 characters.
2. Extracts markdown headings from markdown cells.
3. Converts them into a hierarchical `vscode.DocumentSymbol[]` tree.
4. Returns that tree to VS Code.

Once VS Code has that symbol tree, it can reuse it across its own UI surfaces, including:

- Outline view
- Breadcrumbs
- Symbol navigation features that consume document symbols

The important contract is the `DocumentSymbol` shape:

- `name`: what VS Code displays
- `selectionRange`: the heading line itself
- `range`: the whole section owned by that heading
- `children`: nested subheadings

Because the extension returns standard document symbols instead of custom data, the structure becomes part of VS Code's normal symbol ecosystem automatically.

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
- `selectionRange` on the heading line itself
- Nested `children` for subheadings

### How Syntax Highlighting Works

The extension uses VS Code's **TextMate Injection Grammar** API to "inject" markdown support into the standard Python highlighter.

1.  **Start of Block**: It identifies the beginning of a markdown cell using markers like `# %% [markdown]` or `# %% markdown`.
2.  **Multiline Continuation (`while` pattern)**: It maintains this block as long as subsequent lines start with a comment `#` (but not another cell marker `# %%`). This ensures the entire multi-line markdown cell is treated as a single cohesive unit.
3.  **Scoped Content**: For each line within the block, the leading `#` and optional trailing space are scoped as a Python comment, while the remaining content is assigned the `text.html.markdown` scope.
4.  **Delegates to Markdown Grammar**: VS Code's built-in Markdown highlighter then takes over for those specific regions, rendering headers, bold text, and lists correctly within the Python comments.

This mechanism ensures that Markdown features like bold, italics, links, and especially headers are correctly colored within the Python file's comments without interfering with normal Python syntax highlighting.

### Regexes Used

```text
Jupytext .py file
  -> detect markdown cells with regex
  -> detect headings with regex
  -> convert headings into DocumentSymbol tree
  -> return DocumentSymbol[] from DocumentSymbolProvider
  -> VS Code renders that tree in Outline, Breadcrumbs, and related symbol UI
```

### Key Design Decisions

- **No cell wrappers**: Outline shows plain headers, not grouped by cells
- **Unified hierarchy**: All headers across all markdown cells are treated as one document
- **Matches markdown behavior**: Outline is identical to what VS Code shows for `.md` files
- **Expand/collapse**: Each header is initialized with `children = []` to enable the tree structure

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
