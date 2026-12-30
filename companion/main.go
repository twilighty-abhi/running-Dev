// Rundev gives you a real, disposable Kubernetes cluster, breaks something in it, and checks your repair.
//
// It only ever talks to its own cluster: every kubectl call uses a kubeconfig file that rundev
// wrote itself, and the kind cluster has a fixed name.
package main

import (
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"strings"
	"time"
)

const usage = `rundev: practise on a real cluster that you can throw away

  rundev up                create the practice cluster (kind, needs Docker)
  rundev list              show the exercises
  rundev start <exercise>  set it up and break it
  rundev check             check your repair
  rundev hint              get the next hint
  rundev explain           see what was wrong and why
  rundev shell             print the command that points kubectl at this cluster
  rundev down              delete the practice cluster

Your other clusters are never touched.
`

func main() {
	flag.Usage = func() { fmt.Fprint(os.Stderr, usage) }
	flag.Parse()
	if err := run(flag.Args(), os.Stdout); err != nil {
		fmt.Fprintln(os.Stderr, "rundev:", err)
		os.Exit(1)
	}
}

func run(args []string, w io.Writer) error {
	if len(args) == 0 {
		fmt.Fprint(w, usage)
		return nil
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return err
	}
	c := newCluster(home)
	st := loadState(c.dir)
	switch args[0] {
	case "up":
		return c.up(w)
	case "down":
		if err := c.down(w); err != nil {
			return err
		}
		return clearState(c.dir)
	case "list":
		return list(w, st)
	case "shell":
		fmt.Fprintf(w, "export KUBECONFIG=%q\n", c.kubeconfig)
		return nil
	case "start":
		if len(args) < 2 {
			return errors.New("which exercise? Try: rundev list")
		}
		e, err := find(args[1])
		if err != nil {
			return err
		}
		if err := c.ready(); err != nil {
			return err
		}
		return start(c, e, w)
	case "check", "hint", "explain":
		if st.Exercise == "" {
			return errors.New("no exercise is running. Try: rundev start <exercise>")
		}
		e, err := find(st.Exercise)
		if err != nil {
			return err
		}
		switch args[0] {
		case "check":
			if err := c.ready(); err != nil {
				return err
			}
			return check(c, e, st, w)
		case "hint":
			return hint(c.dir, e, st, w)
		default:
			fmt.Fprintf(w, "%s\n\nLesson: %s\n", wrap(e.Explain), lessonURL(e.Lesson))
			return nil
		}
	case "help", "-h", "--help":
		fmt.Fprint(w, usage)
		return nil
	}
	return fmt.Errorf("unknown command %q. Try: rundev help", args[0])
}

func list(w io.Writer, st state) error {
	all, err := exercises()
	if err != nil {
		return err
	}
	for _, e := range all {
		mark := " "
		if st.Done[e.ID] {
			mark = "x"
		}
		fmt.Fprintf(w, "[%s] %-18s %s\n", mark, e.ID, e.Title)
	}
	return nil
}

func start(c cluster, e exercise, w io.Writer) error {
	fmt.Fprintf(w, "Setting up %q. This takes a moment.\n", e.Title)
	if err := c.reset(); err != nil {
		return err
	}
	if err := c.apply(e.manifests); err != nil {
		return err
	}
	for _, s := range e.After {
		time.Sleep(time.Duration(s.Wait) * time.Second)
		if out, err := c.kubectl(strings.Fields(s.Kubectl)...); err != nil && !s.MayFail {
			return fmt.Errorf("setup step failed: %w: %s", err, out)
		}
	}
	st := loadState(c.dir)
	st.Exercise, st.Hints, st.Started = e.ID, 0, time.Now()
	if err := st.save(c.dir); err != nil {
		return err
	}
	fmt.Fprintf(w, "\n%s\n\n%s\n\nIn another terminal:\n  export KUBECONFIG=%q\n  kubectl get all -n shop\n\nWhen you think it is fixed: rundev check\n", strings.ToUpper(e.Title), wrap(e.Brief), c.kubeconfig)
	return nil
}

func check(c cluster, e exercise, st state, w io.Writer) error {
	failed := 0
	for _, k := range e.Checks {
		ok, got := c.verify(k)
		mark := "ok  "
		if !ok {
			mark = "not "
			failed++
		}
		fmt.Fprintf(w, "%s %s\n", mark, k.Says)
		if !ok && got != "" {
			fmt.Fprintf(w, "       now: %s\n", got)
		}
	}
	if failed > 0 {
		fmt.Fprintln(w, "\nNot there yet. rundev hint gives you a nudge.")
		return nil
	}
	if st.Done == nil {
		st.Done = map[string]bool{}
	}
	st.Done[e.ID] = true
	if err := st.save(c.dir); err != nil {
		return err
	}
	fmt.Fprintf(w, "\nFixed, in %s with %d hints.\n\n%s\n\nLesson: %s\n", time.Since(st.Started).Round(time.Second), st.Hints, wrap(e.Explain), lessonURL(e.Lesson))
	return nil
}

func hint(dir string, e exercise, st state, w io.Writer) error {
	if st.Hints >= len(e.Hints) {
		fmt.Fprintln(w, "That was the last hint. rundev explain shows the whole story.")
		return nil
	}
	fmt.Fprintf(w, "Hint %d of %d: %s\n", st.Hints+1, len(e.Hints), wrap(e.Hints[st.Hints]))
	st.Hints++
	return st.save(dir)
}

func lessonURL(id string) string {
	return "https://twilighty-abhi.github.io/running-Dev/learn/" + id
}

// wrap breaks text at 88 columns and keeps blank lines.
func wrap(s string) string {
	var out []string
	for _, p := range strings.Split(strings.TrimSpace(s), "\n\n") {
		var line string
		for _, word := range strings.Fields(p) {
			if line != "" && len(line)+1+len(word) > 88 {
				out = append(out, line)
				line = ""
			}
			if line != "" {
				line += " "
			}
			line += word
		}
		out = append(out, line, "")
	}
	return strings.TrimRight(strings.Join(out, "\n"), "\n")
}
