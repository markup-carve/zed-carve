# zed-carve

[![CI](https://img.shields.io/github/actions/workflow/status/markup-carve/zed-carve/ci.yml?branch=main&label=CI)](https://github.com/markup-carve/zed-carve/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/markup-carve/zed-carve)](https://github.com/markup-carve/zed-carve/releases/latest)
[![License](https://img.shields.io/github/license/markup-carve/zed-carve)](LICENSE)

Carve support for Zed with Tree-sitter highlighting and managed `carve-lsp` integration. The extension pins the Tree-sitter grammar by commit in [extension.toml](extension.toml). Zed checks npm for the latest `carve-lsp` when the server first starts. See the [Carve documentation](https://markup-carve.github.io/carve/) for the markup language.

## Features

- Highlighting and fenced code injections.
- Diagnostics, completion, navigation, and formatting.

## Install

Install [Carve from the Zed extension registry](https://zed.dev/extensions/carve).

## Usage

Open a `.crv` file to use Carve highlighting and language server features.

## Documentation

- [Carve documentation](https://markup-carve.github.io/carve/)
- [Setup and full guide](docs/guide.md)
- [Documentation index](docs/README.md)
