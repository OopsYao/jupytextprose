# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-06-08

### Added

- Markdown cell syntax highlighting — Injects TextMate grammar into Python files to highlight markdown cell content (`# %% [markdown]`) with proper heading, bold, italic, and link scopes using VS Code's built-in Markdown grammar.
- Outline navigation — Registers a `DocumentSymbolProvider` that parses markdown headings from Jupytext cells and presents a hierarchical tree in VS Code's Outline view, breadcrumbs, and symbol navigation.
