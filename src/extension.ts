import * as vscode from 'vscode';

function isJupytextFile(document: vscode.TextDocument): boolean {
    const text = document.getText();
    const firstLines = text.substring(0, 2000);
    return firstLines.includes('# %%');
}

interface HeaderInfo {
    level: number;
    name: string;
    line: number;
    endLine: number;
}

function parseMarkdownHeader(line: string): { level: number; name: string } | undefined {
    const headerRegex = /^(#{1,6})\s+(.+?)\s*$/;
    const commentedMatch = line.match(/^\s*#\s?(.*)$/);

    if (commentedMatch) {
        const uncommented = commentedMatch[1];
        const nestedHeaderMatch = uncommented.match(headerRegex);
        if (!nestedHeaderMatch) {
            return undefined;
        }

        return {
            level: nestedHeaderMatch[1].length,
            name: nestedHeaderMatch[2].trim()
        };
    }

    const directMatch = line.match(headerRegex);
    if (!directMatch) {
        return undefined;
    }

    return {
        level: directMatch[1].length,
        name: directMatch[2].trim()
    };
}

function collectAllHeaders(document: vscode.TextDocument): HeaderInfo[] {
    const text = document.getText();
    const lines = text.split('\n');
    const headers: Array<Omit<HeaderInfo, 'endLine'>> = [];

    const cellMarkerRegex = /^#\s*%%\s*(?:\[markdown\]|markdown)\s*$/i;

    let inMarkdownCell = false;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        if (cellMarkerRegex.test(line)) {
            inMarkdownCell = true;
            continue;
        }

        if (line.trim().startsWith('# %%') && !cellMarkerRegex.test(line)) {
            inMarkdownCell = false;
            continue;
        }

        if (inMarkdownCell) {
            const header = parseMarkdownHeader(line);
            if (header) {
                headers.push({
                    level: header.level,
                    name: header.name,
                    line: i
                });
            }
        }
    }

    const headersWithRanges: HeaderInfo[] = headers.map((header, index) => {
        let endLine = lines.length - 1;

        for (let nextIndex = index + 1; nextIndex < headers.length; nextIndex++) {
            if (headers[nextIndex].level <= header.level) {
                endLine = headers[nextIndex].line - 1;
                break;
            }
        }

        return {
            ...header,
            endLine
        };
    });

    console.log('[Jupytext Outline] Found headers:', JSON.stringify(headersWithRanges));
    return headersWithRanges;
}

function buildSymbolHierarchy(document: vscode.TextDocument, headers: HeaderInfo[]): vscode.DocumentSymbol[] {
    if (headers.length === 0) {
        console.log('[Jupytext Outline] No headers found');
        return [];
    }

    const rootSymbols: vscode.DocumentSymbol[] = [];
    const stack: Array<{ level: number; symbol: vscode.DocumentSymbol }> = [];

    for (const header of headers) {
        const lineEndCharacter = document.lineAt(header.line).text.length;
        const endLineCharacter = document.lineAt(header.endLine).text.length;
        const symbol = new vscode.DocumentSymbol(
            header.name,
            'markdown',
            vscode.SymbolKind.String,
            new vscode.Range(header.line, 0, header.endLine, endLineCharacter),
            new vscode.Range(header.line, 0, header.line, lineEndCharacter)
        );
        symbol.children = [];

        console.log(`[Jupytext Outline] Processing: ${'#'.repeat(header.level)} ${header.name} (level=${header.level}, stack.length=${stack.length})`);

        while (stack.length > 0 && stack[stack.length - 1].level >= header.level) {
            stack.pop();
        }

        if (stack.length === 0) {
            rootSymbols.push(symbol);
            console.log(`[Jupytext Outline] Added as root: ${header.name}`);
        } else {
            const parent = stack[stack.length - 1].symbol;
            parent.children.push(symbol);
            console.log(`[Jupytext Outline] Added as child of: ${parent.name}, children count: ${parent.children.length}`);
        }

        stack.push({ level: header.level, symbol });
    }

    console.log('[Jupytext Outline] Root symbols:', rootSymbols.length);
    for (const root of rootSymbols) {
        console.log(`[Jupytext Outline] Root: ${root.name}, children: ${root.children.length}`);
        for (const child of root.children) {
            console.log(`[Jupytext Outline]   Child: ${child.name}, children: ${child.children.length}`);
        }
    }

    return rootSymbols;
}

export function activate(context: vscode.ExtensionContext) {
    console.log('[Jupytext Outline] Extension activating...');

    const provider: vscode.DocumentSymbolProvider = {
        provideDocumentSymbols(document: vscode.TextDocument, token: vscode.CancellationToken): vscode.ProviderResult<vscode.DocumentSymbol[]> {
            console.log('[Jupytext Outline] provideDocumentSymbols called for:', document.fileName);

            if (!isJupytextFile(document)) {
                console.log('[Jupytext Outline] Not a Jupytext file');
                return undefined;
            }

            console.log('[Jupytext Outline] Detected as Jupytext file');

            const headers = collectAllHeaders(document);

            if (headers.length === 0) {
                console.log('[Jupytext Outline] No markdown headers found');
                return undefined;
            }

            const symbols = buildSymbolHierarchy(document, headers);
            console.log('[Jupytext Outline] Returning symbols:', symbols.length);
            return symbols;
        }
    };

    const disposable = vscode.languages.registerDocumentSymbolProvider(
        { scheme: 'file', language: 'python', pattern: '**/*.py' },
        provider,
        {
            label: 'Jupytext Outline'
        }
    );

    context.subscriptions.push(disposable);
    console.log('[Jupytext Outline] Extension activated');
}

export function deactivate() {}
