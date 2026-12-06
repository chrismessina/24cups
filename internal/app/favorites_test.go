package app

import (
	"fmt"
	"testing"
)

func favoriters(t *testing.T, c *client, path string) []string {
	t.Helper()
	var d CoffeeDetail
	if st := c.do("GET", path, "", &d); st != 200 {
		t.Fatalf("get %s: %d", path, st)
	}
	var names []string
	for _, f := range d.FavoritedBy {
		names = append(names, f.DisplayName)
	}
	return names
}

func TestFavoritedBy(t *testing.T) {
	srv := setup(t)
	u := users(t, newClient(t, srv), 4)
	var g Group
	u[0].do("POST", "/groups", `{"name":"Crew"}`, &g)
	for _, c := range []*client{u[1], u[3]} {
		if st := c.do("POST", "/groups/join", `{"code":"`+g.InviteCode+`"}`, nil); st != 200 {
			t.Fatalf("join: %d", st)
		}
	}
	// u[0..2] rate and favorite; u[3] (a member) only opens, so it's blind.
	for _, c := range u[:3] {
		if _, st := brewWith(c, 1, ``, ``); st != 201 {
			t.Fatalf("brew: %d", st)
		}
		if st := c.do("PUT", "/coffees/1/favorite", "", nil); st != 204 {
			t.Fatalf("favorite: %d", st)
		}
	}
	u[3].do("POST", "/coffees/1/open", "", nil)

	// Group mates only, never yourself, never outsiders.
	if got := favoriters(t, u[0], "/coffees/1"); len(got) != 1 || got[0] != "taster1" {
		t.Errorf("u0 sees %v", got)
	}
	if got := favoriters(t, u[1], "/coffees/1"); len(got) != 1 || got[0] != "taster0" {
		t.Errorf("u1 sees %v", got)
	}
	if got := favoriters(t, u[2], "/coffees/1"); got != nil {
		t.Errorf("outsider sees %v", got)
	}
	if got := favoriters(t, u[3], "/coffees/1"); got != nil {
		t.Errorf("blind taster sees %v", got)
	}
	if got := favoriters(t, newClient(t, srv), "/coffees/1?spoilers=1"); got != nil {
		t.Errorf("signed-out visitor sees %v", got)
	}

	// The group view uses group names.
	if st := u[1].do("PUT", fmt.Sprintf("/groups/%d/name", g.ID), `{"displayName":"Bee"}`, nil); st != 200 {
		t.Fatalf("set group name: %d", st)
	}
	var gd GroupCoffeeDetail
	if st := u[0].do("GET", fmt.Sprintf("/groups/%d/coffees/1", g.ID), "", &gd); st != 200 {
		t.Fatalf("group coffee: %d", st)
	}
	if f := gd.Coffee.FavoritedBy; len(f) != 1 || f[0].DisplayName != "Bee" {
		t.Errorf("group view favoritedBy = %+v", f)
	}

	// Unfavoriting removes them.
	u[1].do("DELETE", "/coffees/1/favorite", "", nil)
	if got := favoriters(t, u[0], "/coffees/1"); got != nil {
		t.Errorf("after unfavorite u0 sees %v", got)
	}
}
