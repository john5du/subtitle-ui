package app

import (
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"os"

	"subtitle-ui/backend/internal/subtitle"
)

// subtitleFileChange describes the paths and backup for one completed disk change.
// An empty from denotes a new file. An empty to denotes a deletion.
type subtitleFileChange struct {
	from, to, backup string
}

func (change subtitleFileChange) undo() error {
	if change.from != "" {
		if err := subtitle.RestoreFile(change.backup, change.from); err != nil {
			return err
		}
	}
	if change.to != "" && !sameFilePath(change.from, change.to) {
		if err := os.Remove(change.to); err != nil && !errors.Is(err, os.ErrNotExist) {
			if change.from != "" {
				if cleanupErr := os.Remove(change.from); cleanupErr != nil {
					return errors.Join(err, fmt.Errorf("remove partially restored subtitle: %w", cleanupErr))
				}
			}
			return err
		}
	}
	return nil
}

func undoFailedSubtitleChange(cause error, changes ...subtitleFileChange) error {
	for i := len(changes) - 1; i >= 0; i-- {
		change := changes[i]
		if err := change.undo(); err != nil {
			cause = errors.Join(cause, fmt.Errorf("restore subtitle after failed update (%s → %s, backup %q): %w", change.from, change.to, change.backup, err))
		}
	}
	return cause
}

func subtitleContentVersion(data []byte) string {
	return fmt.Sprintf("%x", sha256.Sum256(data))
}

func subtitleFileVersion(path string) (string, error) {
	file, err := os.Open(path)
	if err != nil {
		return "", err
	}
	defer file.Close()
	hash := sha256.New()
	if _, err := io.Copy(hash, file); err != nil {
		return "", err
	}
	return fmt.Sprintf("%x", hash.Sum(nil)), nil
}
