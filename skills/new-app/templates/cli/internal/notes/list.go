package notes

import (
	"context"
	"errors"
	"fmt"
)

// errCursorLoop stops ListAll when the service hands back a cursor it already gave.
var errCursorLoop = errors.New("the service returned the same page cursor twice")

// Lister is the part of Client that ListAll needs.
type Lister interface {
	List(ctx context.Context, limit int, cursor string) (Page, error)
}

// ListAll follows next_cursor from the start until the last page and returns every note,
// newest first. pageSize is the number of notes fetched per request (1 to MaxLimit).
func ListAll(ctx context.Context, c Lister, pageSize int) ([]Note, error) {
	var (
		all    []Note
		cursor string
		seen   = map[string]bool{}
	)
	for page := 1; ; page++ {
		p, err := c.List(ctx, pageSize, cursor)
		if err != nil {
			return nil, fmt.Errorf("page %d: %w", page, err)
		}
		all = append(all, p.Items...)
		if p.NextCursor == nil || *p.NextCursor == "" {
			return all, nil
		}
		if seen[*p.NextCursor] {
			return nil, fmt.Errorf("page %d: %w", page, errCursorLoop)
		}
		seen[*p.NextCursor] = true
		cursor = *p.NextCursor
	}
}
