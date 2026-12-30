package main

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

const (
	name      = "running-dev"
	namespace = "shop"
)

const kindConfig = `kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
  - role: worker
  - role: worker
`

// cluster is the one kind cluster that rundev owns.
type cluster struct {
	dir        string
	kubeconfig string
}

func newCluster(home string) cluster {
	dir := filepath.Join(home, ".running-dev")
	return cluster{dir: dir, kubeconfig: filepath.Join(dir, "kubeconfig")}
}

func (c cluster) command(stdin string, bin string, args ...string) (string, error) {
	cmd := exec.Command(bin, args...)
	// Set explicitly, so a KUBECONFIG from the caller's shell is never used.
	cmd.Env = append(without(os.Environ(), "KUBECONFIG"), "KUBECONFIG="+c.kubeconfig)
	if stdin != "" {
		cmd.Stdin = strings.NewReader(stdin)
	}
	var out bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &out
	err := cmd.Run()
	return strings.TrimSpace(out.String()), err
}

func without(env []string, key string) []string {
	var out []string
	for _, e := range env {
		if !strings.HasPrefix(e, key+"=") {
			out = append(out, e)
		}
	}
	return out
}

// kubectl always names the file and the context, so it cannot reach another cluster.
func (c cluster) kubectl(args ...string) (string, error) {
	return c.command("", "kubectl", c.scoped(args)...)
}

func (c cluster) scoped(args []string) []string {
	return append([]string{"--kubeconfig", c.kubeconfig, "--context", "kind-" + name, "--namespace", namespace}, args...)
}

func (c cluster) exists() (bool, error) {
	out, err := c.command("", "kind", "get", "clusters")
	if err != nil {
		return false, fmt.Errorf("kind get clusters: %s", out)
	}
	for _, l := range strings.Split(out, "\n") {
		if l == name {
			return true, nil
		}
	}
	return false, nil
}

func (c cluster) up(w io.Writer) error {
	for _, bin := range []string{"docker", "kind", "kubectl"} {
		if _, err := exec.LookPath(bin); err != nil {
			return fmt.Errorf("%s is not installed. See https://kind.sigs.k8s.io/docs/user/quick-start/", bin)
		}
	}
	if out, err := c.command("", "docker", "info"); err != nil {
		return fmt.Errorf("Docker is not running: %s", lastLine(out))
	}
	if err := os.MkdirAll(c.dir, 0o700); err != nil {
		return err
	}
	ok, err := c.exists()
	if err != nil {
		return err
	}
	if ok {
		if out, err := c.command("", "kind", "export", "kubeconfig", "--name", name, "--kubeconfig", c.kubeconfig); err != nil {
			return errors.New(out)
		}
		fmt.Fprintln(w, "The practice cluster is already there.")
		return nil
	}
	fmt.Fprintln(w, "Creating a cluster with one control plane and two workers. The first time takes a few minutes.")
	if out, err := c.command(kindConfig, "kind", "create", "cluster", "--name", name, "--kubeconfig", c.kubeconfig, "--config", "-", "--wait", "120s"); err != nil {
		return fmt.Errorf("kind could not create the cluster:\n%s", out)
	}
	fmt.Fprintln(w, "Ready. Next: rundev list")
	return nil
}

func (c cluster) down(w io.Writer) error {
	ok, err := c.exists()
	if err != nil || !ok {
		fmt.Fprintln(w, "There is no practice cluster to delete.")
		return err
	}
	if out, err := c.command("", "kind", "delete", "cluster", "--name", name, "--kubeconfig", c.kubeconfig); err != nil {
		return errors.New(out)
	}
	fmt.Fprintln(w, "The practice cluster is gone.")
	return nil
}

func (c cluster) ready() error {
	if _, err := os.Stat(c.kubeconfig); err != nil {
		return errors.New("there is no practice cluster. Try: rundev up")
	}
	if out, err := c.kubectl("get", "nodes", "--request-timeout=10s"); err != nil {
		return fmt.Errorf("the practice cluster does not answer: %s", lastLine(out))
	}
	return nil
}

// reset returns the cluster to a clean state between exercises.
func (c cluster) reset() error {
	// An exercise may leave finalizers behind; clear them so the namespace can go.
	if out, err := c.kubectl("get", "configmaps,pods,services,deployments", "-o", "name"); err == nil {
		for _, o := range strings.Fields(out) {
			if f, _ := c.kubectl("get", o, "-o", "jsonpath={.metadata.finalizers}"); f != "" {
				c.kubectl("patch", o, "--type=merge", "-p", `{"metadata":{"finalizers":null}}`)
			}
		}
	}
	if out, err := c.kubectl("delete", "namespace", namespace, "--ignore-not-found", "--timeout=90s"); err != nil {
		return fmt.Errorf("could not clean up: %s", out)
	}
	for _, args := range [][]string{{"uncordon", "-l", "!node-role.kubernetes.io/control-plane"}, {"label", "nodes", "--all", "disk-"}, {"create", "namespace", namespace}} {
		if out, err := c.kubectl(args...); err != nil {
			return fmt.Errorf("could not prepare: %s", out)
		}
	}
	// Pods need the default service account, which appears a moment after the namespace.
	for range 30 {
		if _, err := c.kubectl("get", "serviceaccount", "default"); err == nil {
			return nil
		}
		time.Sleep(500 * time.Millisecond)
	}
	return errors.New("the namespace never became ready")
}

func (c cluster) apply(manifests string) error {
	if out, err := c.command(manifests, "kubectl", c.scoped([]string{"apply", "-f", "-"})...); err != nil {
		return fmt.Errorf("kubectl apply: %s", out)
	}
	return nil
}

// verify polls until the check passes or its time runs out, and returns what it last saw.
func (c cluster) verify(k step) (bool, string) {
	wait := time.Duration(k.Within) * time.Second
	if wait == 0 {
		wait = 5 * time.Second
	}
	deadline := time.Now().Add(wait)
	for {
		out, err := c.kubectl(strings.Fields(k.Kubectl)...)
		if k.passes(out, err) {
			return true, out
		}
		if time.Now().After(deadline) {
			return false, lastLine(out)
		}
		time.Sleep(2 * time.Second)
	}
}

func lastLine(s string) string {
	l := strings.Split(strings.TrimSpace(s), "\n")
	return l[len(l)-1]
}
