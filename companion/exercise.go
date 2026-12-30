package main

import (
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"time"
)

//go:embed exercises
var files embed.FS

// exercise is one broken situation: exercises/<id>/exercise.json and manifests.yaml.
type exercise struct {
	ID        string   `json:"-"`
	Order     int      `json:"order"`
	Title     string   `json:"title"`
	Brief     string   `json:"brief"`
	Lesson    string   `json:"lesson"`
	Hints     []string `json:"hints"`
	Explain   string   `json:"explain"`
	After     []step   `json:"after"`
	Checks    []step   `json:"checks"`
	Solution  []step   `json:"solution"`
	manifests string
}

// step is a kubectl command. As a check it must succeed and print what is expected.
type step struct {
	Kubectl string `json:"kubectl"`
	Says    string `json:"says,omitempty"`
	Equals  string `json:"equals,omitempty"`
	Has     string `json:"has,omitempty"`
	AtLeast *int   `json:"atLeast,omitempty"`
	AtMost  *int   `json:"atMost,omitempty"`
	Fails   bool   `json:"fails,omitempty"`
	MayFail bool   `json:"mayFail,omitempty"`
	Within  int    `json:"within,omitempty"`
	Wait    int    `json:"wait,omitempty"`
}

func (s step) passes(out string, err error) bool {
	if s.Fails {
		return err != nil
	}
	if err != nil {
		return false
	}
	if s.Equals != "" && out != s.Equals {
		return false
	}
	if s.Has != "" && !strings.Contains(out, s.Has) {
		return false
	}
	if s.AtLeast != nil || s.AtMost != nil {
		n := 0
		for _, f := range strings.Fields(out) {
			v, err := strconv.Atoi(f)
			if err != nil {
				return false
			}
			n += v
		}
		if s.AtLeast != nil && n < *s.AtLeast || s.AtMost != nil && n > *s.AtMost {
			return false
		}
	}
	return true
}

func exercises() ([]exercise, error) {
	dirs, err := files.ReadDir("exercises")
	if err != nil {
		return nil, err
	}
	var all []exercise
	for _, d := range dirs {
		e, err := find(d.Name())
		if err != nil {
			return nil, err
		}
		all = append(all, e)
	}
	sort.Slice(all, func(i, j int) bool { return all[i].Order < all[j].Order })
	return all, nil
}

func find(id string) (exercise, error) {
	e := exercise{ID: id}
	b, err := files.ReadFile("exercises/" + id + "/exercise.json")
	if errors.Is(err, os.ErrNotExist) {
		return e, fmt.Errorf("there is no exercise called %q. Try: rundev list", id)
	}
	if err != nil {
		return e, err
	}
	if err := json.Unmarshal(b, &e); err != nil {
		return e, fmt.Errorf("%s: %w", id, err)
	}
	m, err := files.ReadFile("exercises/" + id + "/manifests.yaml")
	e.manifests = string(m)
	return e, err
}

type state struct {
	Exercise string          `json:"exercise"`
	Hints    int             `json:"hints"`
	Started  time.Time       `json:"started"`
	Done     map[string]bool `json:"done"`
}

func statePath(dir string) string { return filepath.Join(dir, "state.json") }

func loadState(dir string) state {
	var s state
	if b, err := os.ReadFile(statePath(dir)); err == nil {
		_ = json.Unmarshal(b, &s) // a damaged file means starting over, which is fine
	}
	return s
}

func (s state) save(dir string) error {
	b, err := json.MarshalIndent(s, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(statePath(dir), b, 0o600)
}

// clearState forgets the running exercise and keeps what was finished.
func clearState(dir string) error {
	s := loadState(dir)
	if s.Exercise == "" {
		return nil
	}
	s.Exercise, s.Hints = "", 0
	return s.save(dir)
}
