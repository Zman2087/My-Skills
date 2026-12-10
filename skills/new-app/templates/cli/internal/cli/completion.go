package cli

import (
	"context"
	"flag"
	"fmt"
	"io"
	"strings"
)

// globalFlagNames are completed for every command.
var globalFlagNames = []string{"--api-url", "--output", "--quiet", "--no-color", "--timeout", "--help"}

func (a *App) completionCommand() *command {
	return &command{
		name:    "completion",
		args:    "bash|zsh|fish",
		summary: "Print a shell completion script",
		description: "Prints a completion script for your shell. Load it in the current shell, or save it\n" +
			"where your shell looks for completions.",
		examples: []string{
			"source <({app} completion bash)",
			"{app} completion zsh > \"${fpath[1]}/_{app}\"",
			"{app} completion fish > ~/.config/fish/completions/{app}.fish",
		},
		setup: func(*flag.FlagSet) runFunc {
			return func(_ context.Context, s *session, args []string) error {
				if len(args) != 1 {
					return usagef("completion", "name one shell: bash, zsh or fish")
				}
				switch args[0] {
				case "bash":
					return a.writeBashCompletion(s.app.Stdout, false)
				case "zsh":
					return a.writeBashCompletion(s.app.Stdout, true)
				case "fish":
					return a.writeFishCompletion(s.app.Stdout)
				}
				return usagef("completion", "unsupported shell %q: use bash, zsh or fish", args[0])
			}
		},
	}
}

// commandFlags returns each command's own flag names ("--limit"), in command order.
func (a *App) commandFlags() ([]string, map[string][]string) {
	var names []string
	flags := map[string][]string{}
	for _, c := range a.commands() {
		names = append(names, c.name)
		for _, row := range commandFlagRows(c) {
			flags[c.name] = append(flags[c.name], strings.TrimSuffix(strings.Fields(row[0])[0], ","))
		}
	}
	return append(names, "help"), flags
}

func shellFuncName(app string) string {
	return "_" + strings.NewReplacer("-", "_", ".", "_").Replace(app)
}

// writeBashCompletion writes a bash script; zsh loads the same script through bashcompinit.
func (a *App) writeBashCompletion(w io.Writer, zsh bool) error {
	names, flags := a.commandFlags()
	fn := shellFuncName(a.Name)
	var b strings.Builder
	if zsh {
		fmt.Fprintf(&b, "#compdef %s\n# zsh completion for %s (uses bash completion via bashcompinit).\n", a.Name, a.Name)
		b.WriteString("autoload -U +X bashcompinit && bashcompinit\n")
	} else {
		fmt.Fprintf(&b, "# bash completion for %s. Load it with: source <(%s completion bash)\n", a.Name, a.Name)
	}
	fmt.Fprintf(&b, "%s() {\n", fn)
	b.WriteString("  local cur=\"${COMP_WORDS[COMP_CWORD]}\" prev=\"${COMP_WORDS[COMP_CWORD-1]}\"\n")
	b.WriteString("  case \"$prev\" in\n")
	b.WriteString("    --output) COMPREPLY=($(compgen -W \"table json\" -- \"$cur\")); return ;;\n")
	b.WriteString("    --body-file) COMPREPLY=($(compgen -f -- \"$cur\")); return ;;\n")
	b.WriteString("  esac\n")
	fmt.Fprintf(&b, "  if [ \"$COMP_CWORD\" -eq 1 ]; then\n    COMPREPLY=($(compgen -W \"%s\" -- \"$cur\")); return\n  fi\n", strings.Join(names, " "))
	b.WriteString("  case \"${COMP_WORDS[1]}\" in\n")
	for _, n := range names {
		switch n {
		case "completion":
			b.WriteString("    completion) COMPREPLY=($(compgen -W \"bash zsh fish\" -- \"$cur\")) ;;\n")
		case "help":
			fmt.Fprintf(&b, "    help) COMPREPLY=($(compgen -W \"%s\" -- \"$cur\")) ;;\n", strings.Join(names, " "))
		default:
			all := append(append([]string{}, flags[n]...), globalFlagNames...)
			fmt.Fprintf(&b, "    %s) COMPREPLY=($(compgen -W \"%s\" -- \"$cur\")) ;;\n", n, strings.Join(all, " "))
		}
	}
	b.WriteString("  esac\n}\n")
	fmt.Fprintf(&b, "complete -F %s %s\n", fn, a.Name)
	_, err := io.WriteString(w, b.String())
	return err
}

func (a *App) writeFishCompletion(w io.Writer) error {
	_, flags := a.commandFlags()
	var b strings.Builder
	fmt.Fprintf(&b, "# fish completion for %s. Save as ~/.config/fish/completions/%s.fish\n", a.Name, a.Name)
	fmt.Fprintf(&b, "complete -c %s -f\n", a.Name)
	for _, c := range a.commands() {
		fmt.Fprintf(&b, "complete -c %s -n __fish_use_subcommand -a %s -d %q\n", a.Name, c.name, c.summary)
	}
	fmt.Fprintf(&b, "complete -c %s -n __fish_use_subcommand -a help -d %q\n", a.Name, "Show help for a command")
	for _, c := range a.commands() {
		for _, f := range flags[c.name] {
			fmt.Fprintf(&b, "complete -c %s -n '__fish_seen_subcommand_from %s' -l %s\n", a.Name, c.name, strings.TrimPrefix(f, "--"))
		}
	}
	fmt.Fprintf(&b, "complete -c %s -n '__fish_seen_subcommand_from completion' -a 'bash zsh fish'\n", a.Name)
	fmt.Fprintf(&b, "complete -c %s -l output -x -a 'table json' -d 'Output format'\n", a.Name)
	for _, g := range globalFlagNames {
		if g != "--output" {
			fmt.Fprintf(&b, "complete -c %s -l %s\n", a.Name, strings.TrimPrefix(g, "--"))
		}
	}
	_, err := io.WriteString(w, b.String())
	return err
}
