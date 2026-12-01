package app

import (
	"fmt"
	"testing"
)

func TestGroupCoffee(t *testing.T) {
	srv := setup(t)
	u := users(t, newClient(t, srv), 5)
	var g Group
	u[0].do("POST", "/groups", `{"name":"Crew"}`, &g)
	for _, c := range u[1:3] {
		if st := c.do("POST", "/groups/join", `{"code":"`+g.InviteCode+`"}`, nil); st != 200 {
			t.Fatalf("join: %d", st)
		}
	}
	// Members love it and taste cherry; outsiders don't and taste smoke.
	for _, c := range u[:3] {
		if _, st := brewWith(c, 1, `"cherry","honey"`, `,"rating":20`); st != 201 {
			t.Fatalf("brew: %d", st)
		}
	}
	for _, c := range u[3:] {
		brewWith(c, 1, `"smoky"`, `,"rating":4`)
	}

	path := fmt.Sprintf("/groups/%d/coffees/1", g.ID)
	var d GroupCoffeeDetail
	if st := u[1].do("GET", path, "", &d); st != 200 {
		t.Fatalf("get: %d", st)
	}
	c := d.Coffee
	if c.Stats.RatingCount != 3 || c.Stats.AvgRating == nil || *c.Stats.AvgRating != 5 {
		t.Errorf("group stats = %+v", c.Stats)
	}
	if c.Distribution[maxRating-1] != 3 || c.Distribution[3] != 0 {
		t.Errorf("group distribution = %v", c.Distribution)
	}
	if c.GroupStats != nil {
		t.Errorf("group view has per-group stats: %+v", c.GroupStats)
	}
	if top := topMap(c.Flavors); c.Flavors.Tasters != 3 || top["cherry"] != 3 || top["smoky"] != 0 {
		t.Errorf("group flavors = %+v", c.Flavors)
	}
	if len(d.Brews) != 3 || d.Group.Name != "Crew" {
		t.Errorf("got %d brews, group %q", len(d.Brews), d.Group.Name)
	}
	for _, b := range d.Brews {
		if b.UserID == u[3].me().ID || b.UserID == u[4].me().ID {
			t.Errorf("outsider brew in group view")
		}
	}

	// Everyone's view is unchanged.
	var all CoffeeDetail
	u[1].do("GET", "/coffees/1", "", &all)
	if all.Stats.RatingCount != 5 || topMap(all.Flavors)["smoky"] != 2 {
		t.Errorf("community stats = %+v flavors %+v", all.Stats, all.Flavors)
	}

	// A private group's view is members-only.
	if st := u[3].do("GET", path, "", nil); st != 404 {
		t.Errorf("outsider got private group coffee: %d", st)
	}
}
