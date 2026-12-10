// Package migrations embeds the SQL migrations so the binary can apply them without the source tree.
package migrations

import "embed"

// FS holds every NNNN_name.up.sql / NNNN_name.down.sql file in this directory.
//
//go:embed *.sql
var FS embed.FS
