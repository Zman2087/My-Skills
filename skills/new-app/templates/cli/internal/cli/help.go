package cli

import (
	"flag"
	"fmt"
	"io"
	"strings"
	"text/tabwriter"

	"placeholder.invalid/module/internal/config"
)

// globalFlagHelp is the "Global flags" section. Name-dependent text never goes in an aligned
// column, so the layout is the same whatever the app is called.
var globalFlagHelp = [][2]string{
	{"--api-url URL", "notes API base URL (default " + config.DefaultAPIURL + ")"},
	{"--output FORMAT", "table or json (default: table on a terminal, json otherwise)"},
	{"--quiet, -q", "print only essential output"},
	{"--no-color", "disable colour (also NO_COLOR=1 or TERM=dumb)"},
	{"--timeout DURATION", "request timeout, e.g. 10s (default " + config.DefaultTimeout.String() + ")"},
	{"--version", "show the version"},
	{"--help, -h", "show help"},
}

// help runs `help [command]`.
func (a *App) help(args []string) error {
	switch len(args) {
	case 0:
		a.writeMainHelp(a.Stdout)
		return nil
	case 1:
		if cmd := a.lookup(args[0]); cmd != nil {
			a.writeCommandHelp(a.Stdout, cmd)
			return nil
		}
		return usagef("", "unknown command %q", args[0])
	}
	return usagef("", "help takes at most one command name")
}

func (a *App) writeMainHelp(w io.Writer) {
	var b strings.Builder
	fmt.Fprintf(&b, "%s works with notes in a notes service from the command line.\n\n", a.Name)
	fmt.Fprintf(&b, "Usage:\n  %s <command> [flags] [arguments]\n\nCommands:\n", a.Name)
	tw := tabwriter.NewWriter(&b, 0, 0, 2, ' ', 0)
	for _, c := range a.commands() {
		_, _ = fmt.Fprintf(tw, "  %s\t%s\n", c.name, c.summary)
	}
	_, _ = fmt.Fprintf(tw, "  %s\t%s\n", "help", "Show help for a command")
	_ = tw.Flush()
	b.WriteString("\nGlobal flags:\n")
	writeFlagTable(&b, globalFlagHelp)
	fmt.Fprintf(&b, "\nEnvironment:\n  %s\n      API base URL (--api-url wins)\n  %s\n      bearer token sent to the API (never printed)\n  NO_COLOR\n      disable colour\n",
		config.EnvAPIURL(a.Name), config.EnvToken(a.Name))
	fmt.Fprintf(&b, "\nConfig file (JSON: api_url, token, output, timeout; must not be readable by others):\n")
	fmt.Fprintf(&b, "  Linux    ~/.config/%s/config.json\n", a.Name)
	fmt.Fprintf(&b, "  macOS    ~/Library/Application Support/%s/config.json\n", a.Name)
	fmt.Fprintf(&b, "  Windows  %%AppData%%\\%s\\config.json\n", a.Name)
	b.WriteString("Precedence: flags, then environment, then the config file, then defaults.\n")
	b.WriteString("\nExit codes:\n  0    success\n  1    error (API, network, config)\n  2    usage error\n  4    note not found\n  130  interrupted\n")
	fmt.Fprintf(&b, "\nExamples:\n  %s list\n  %s create --title \"Groceries\" --body \"Milk, eggs\"\n  %s get <id> --output json\n",
		a.Name, a.Name, a.Name)
	fmt.Fprintf(&b, "\nRun '%s <command> --help' for more about a command.\n", a.Name)
	_, _ = io.WriteString(w, b.String())
}

func (a *App) writeCommandHelp(w io.Writer, cmd *command) {
	var b strings.Builder
	usage := a.Name + " " + cmd.name
	if cmd.args != "" {
		usage += " " + cmd.args
	}
	fmt.Fprintf(&b, "%s\n\nUsage:\n  %s [flags]\n\n%s\n", cmd.summary, usage, cmd.description)

	if rows := commandFlagRows(cmd); len(rows) > 0 {
		b.WriteString("\nFlags:\n")
		writeFlagTable(&b, rows)
	}
	b.WriteString("\nGlobal flags:\n")
	writeFlagTable(&b, globalFlagHelp)
	if len(cmd.examples) > 0 {
		b.WriteString("\nExamples:\n")
		for _, e := range cmd.examples {
			fmt.Fprintf(&b, "  %s\n", strings.ReplaceAll(e, "{app}", a.Name))
		}
	}
	_, _ = io.WriteString(w, b.String())
}

// commandFlagRows lists a command's own flags, sorted, with aliases folded in.
func commandFlagRows(cmd *command) [][2]string {
	fs := flag.NewFlagSet(cmd.name, flag.ContinueOnError)
	cmd.setup(fs)
	short := map[string]string{}
	for s, long := range cmd.aliases {
		short[long] = s
	}
	var rows [][2]string
	fs.VisitAll(func(f *flag.Flag) {
		if _, isAlias := cmd.aliases[f.Name]; isAlias {
			return
		}
		valueName, usage := flag.UnquoteUsage(f)
		name := "--" + f.Name
		if s, ok := short[f.Name]; ok {
			name += ", -" + s
		}
		if valueName != "" && valueName != "value" {
			name += " " + valueName
		}
		if f.DefValue != "" && f.DefValue != "false" && f.DefValue != "0" {
			usage += " (default " + f.DefValue + ")"
		}
		rows = append(rows, [2]string{name, usage})
	})
	return rows
}

func writeFlagTable(b *strings.Builder, rows [][2]string) {
	tw := tabwriter.NewWriter(b, 0, 0, 2, ' ', 0)
	for _, r := range rows {
		_, _ = fmt.Fprintf(tw, "  %s\t%s\n", r[0], r[1])
	}
	_ = tw.Flush()
}
