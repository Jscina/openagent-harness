# openagent-harness Makefile
#
# Key targets:
#   make wasm       — rebuild the WASM plugin module (requires wasm-pack)
#   make build      — build the native harness binary
#   make test       — run all Rust tests
#   make install    — install agent configs into ~/.config/opencode/agents/
#   make fmt        — run cargo fmt + clippy

.PHONY: wasm build test install fmt

# ── WASM ─────────────────────────────────────────────────────────────────────

# Recompile the Rust DAG state machine to WASM and regenerate the JS/TS glue
# files that plugin/harness.ts imports at runtime.
#
# Requires: wasm-pack 0.14.0  (cargo install wasm-pack --version 0.14.0 --locked)
# and the Rust toolchain pinned in rust-toolchain.toml.

CARGO_HOME ?= $(HOME)/.cargo
RUST_SYSROOT = $(shell rustc --print sysroot)
RUST_COMMIT = $(shell rustc -vV | sed -n 's/^commit-hash: //p')
# Panic locations embed absolute source paths; remap them so the committed .wasm is host-independent.
WASM_RUSTFLAGS = --remap-path-prefix=$(CURDIR)=/build \
	--remap-path-prefix=$(CARGO_HOME)=/cargo \
	--remap-path-prefix=$(RUST_SYSROOT)/lib/rustlib/src/rust=/rustc/$(RUST_COMMIT)

wasm:
	RUSTFLAGS="$(WASM_RUSTFLAGS)" wasm-pack build --target web --out-dir plugin/wasm
	rm -f plugin/wasm/.gitignore plugin/wasm/package.json plugin/wasm/README.md
	@echo "✓  WASM rebuilt → plugin/wasm/"

# ── Native binary ─────────────────────────────────────────────────────────────

build:
	cargo build --release

# ── Tests ─────────────────────────────────────────────────────────────────────

test:
	cargo test

test-ts:
	npm --prefix plugin test

# ── Install agent configs ─────────────────────────────────────────────────────

install:
	cargo run --release -- install

# ── Formatting / linting ──────────────────────────────────────────────────────

fmt:
	cargo fmt
	cargo clippy
