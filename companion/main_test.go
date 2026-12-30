package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"slices"
	"strings"
	"testing"
)

func TestExercisesAreComplete(t *testing.T) {
	all, err := exercises()
	if err != nil {
		t.Fatal(err)
	}
	if len(all) < 8 {
		t.Fatalf("only %d exercises", len(all))
	}
	course, err := os.ReadFile("../content/course.yaml")
	if err != nil {
		t.Fatal(err)
	}
	for i, e := range all {
		if e.Order != i+1 {
			t.Errorf("%s: order is %d, want %d", e.ID, e.Order, i+1)
		}
		if e.Title == "" || e.Brief == "" || e.Explain == "" || len(e.Hints) < 2 || len(e.Checks) < 2 || len(e.Solution) == 0 || e.manifests == "" {
			t.Errorf("%s: something is missing", e.ID)
		}
		part, slug, _ := strings.Cut(e.Lesson, "/")
		if !strings.Contains(string(course), "- id: "+part+"\n") || !strings.Contains(string(course), "\n      "+slug+":") {
			t.Errorf("%s: lesson %q is not in the curriculum", e.ID, e.Lesson)
		}
		for _, k := range e.Checks {
			if k.Says == "" || k.Equals == "" && k.Has == "" && !k.Fails && k.AtLeast == nil && k.AtMost == nil && !strings.HasPrefix(k.Kubectl, "get deployment search") {
				t.Errorf("%s: check %q expects nothing", e.ID, k.Kubectl)
			}
		}
		if strings.Contains(e.manifests, "namespace:") || strings.Contains(strings.ToLower(e.manifests), "kind: cluster") {
			t.Errorf("%s: manifests must stay in the practice namespace", e.ID)
		}
	}
}

func TestKubectlCannotReachAnotherCluster(t *testing.T) {
	c := newCluster("/home/x")
	got := c.scoped([]string{"get", "pods"})
	want := []string{"--kubeconfig", "/home/x/.running-dev/kubeconfig", "--context", "kind-running-dev", "--namespace", "shop", "get", "pods"}
	if !slices.Equal(got, want) {
		t.Errorf("got %v", got)
	}
	if e := without([]string{"A=1", "KUBECONFIG=/prod", "KUBECONFIG_X=2"}, "KUBECONFIG"); !slices.Equal(e, []string{"A=1", "KUBECONFIG_X=2"}) {
		t.Errorf("KUBECONFIG leaked: %v", e)
	}
}

func TestStepPasses(t *testing.T) {
	n := func(i int) *int { return &i }
	boom := errors.New("exit 1")
	for _, x := range []struct {
		s    step
		out  string
		err  error
		want bool
	}{
		{step{Equals: "2"}, "2", nil, true}, {step{Equals: "2"}, "", nil, false}, {step{Has: "Welcome"}, "<h1>Welcome</h1>", nil, true},
		{step{Has: "x"}, "x", boom, false}, {step{Fails: true}, "", boom, true}, {step{Fails: true}, "ok", nil, false},
		{step{AtLeast: n(2)}, "3", nil, true}, {step{AtLeast: n(2)}, "", nil, false}, {step{AtMost: n(0)}, "", nil, true}, {step{AtMost: n(0)}, "80 80", nil, false}, {step{AtLeast: n(1)}, "many", nil, false},
	} {
		if got := x.s.passes(x.out, x.err); got != x.want {
			t.Errorf("%+v with %q, %v: got %v", x.s, x.out, x.err, got)
		}
	}
}

func TestStateSurvivesDamage(t *testing.T) {
	d := t.TempDir()
	if s := loadState(d); s.Exercise != "" {
		t.Error("expected an empty state")
	}
	if err := (state{Exercise: "no-answer", Done: map[string]bool{"a": true}}).save(d); err != nil {
		t.Fatal(err)
	}
	if err := clearState(d); err != nil {
		t.Fatal(err)
	}
	if s := loadState(d); s.Exercise != "" || !s.Done["a"] {
		t.Errorf("got %+v", s)
	}
	os.WriteFile(statePath(d), []byte("{"), 0o600)
	if s := loadState(d); s.Exercise != "" {
		t.Error("a damaged file should mean a fresh start")
	}
}

func TestUnknownCommands(t *testing.T) {
	for _, a := range [][]string{{"nope"}, {"start"}} {
		if err := run(a, &bytes.Buffer{}); err == nil {
			t.Errorf("%v should fail", a)
		}
	}
	if _, err := find("../go.mod"); err == nil {
		t.Error("an exercise name must not walk the file system")
	}
}

// Runs every exercise against a real cluster: broken at first, fixed by its solution.
// Needs `rundev up` first, then: RUNDEV_CLUSTER=1 go test -run Cluster -v -timeout 30m
func TestClusterExercises(t *testing.T) {
	if os.Getenv("RUNDEV_CLUSTER") == "" {
		t.Skip("set RUNDEV_CLUSTER=1 to use the practice cluster")
	}
	home, _ := os.UserHomeDir()
	c := newCluster(home)
	if err := c.ready(); err != nil {
		t.Fatal(err)
	}
	c.dir = t.TempDir() // keep the learner's own progress out of it
	all, _ := exercises()
	for _, e := range all {
		if only := os.Getenv("ONLY"); only != "" && only != e.ID {
			continue
		}
		t.Run(e.ID, func(t *testing.T) {
			var out bytes.Buffer
			if err := start(c, e, &out); err != nil {
				t.Fatal(err)
			}
			broken := 0
			for _, k := range e.Checks {
				k.Within = min(k.Within, 25)
				if ok, _ := c.verify(k); !ok {
					broken++
				}
			}
			if broken == 0 {
				t.Fatal("it is not broken to begin with")
			}
			for _, s := range e.Solution {
				if o, err := c.kubectl(strings.Fields(s.Kubectl)...); err != nil {
					t.Fatalf("%s: %s", s.Kubectl, o)
				}
			}
			for _, k := range e.Checks {
				if ok, got := c.verify(k); !ok {
					b, _ := json.Marshal(k)
					t.Errorf("still failing after the solution: %s\n%s", b, got)
				}
			}
		})
	}
}
