package app

import (
	"database/sql"
	"net/http/httptest"
	"path/filepath"
	"testing"
)

func TestPartialPreset(t *testing.T) {
	srv := setup(t)
	a := newClient(t, srv)
	a.do("POST", "/auth/register", `{"username":"alice","password":"password1"}`, nil)

	// Dose and temp only: no equipment, ratio or target time.
	var r Recipe
	if s := a.do("POST", "/recipes", `{"name":"Aiden","doseG":20,"tempC":93}`, &r); s != 201 {
		t.Fatalf("create partial: %d", s)
	}
	if r.Method != "" || r.Ratio != nil || r.TargetTimeS != nil || r.DoseG == nil || *r.DoseG != 20 || r.TempC == nil || *r.TempC != 93 {
		t.Errorf("partial preset = %+v", r)
	}
	var list []Recipe
	a.do("GET", "/recipes", "", &list)
	if len(list) != 1 || list[0].Ratio != nil || list[0].Method != "" {
		t.Errorf("list = %+v", list)
	}
	if s := a.do("POST", "/recipes", `{"name":"Empty"}`, nil); s != 400 {
		t.Errorf("empty preset: %d", s)
	}
	if s := a.do("POST", "/recipes", `{"name":"Bad","ratio":0.1}`, nil); s != 400 {
		t.Errorf("bad ratio: %d", s)
	}
	// Brews still need equipment and a ratio.
	if s := a.do("POST", "/brews", `{"coffeeId":1,"recipeId":`+itoa(r.ID)+`,"doseG":20,"tempC":93}`, nil); s != 400 {
		t.Errorf("brew without ratio: %d", s)
	}
}

// The v10 rebuild of recipes must not trigger ON DELETE SET NULL on
// brews.recipe_id. Re-running it on a current database exercises the same
// drop-and-rename.
func TestRecipeRebuildKeepsBrewLinks(t *testing.T) {
	dbPath := filepath.Join(t.TempDir(), "t.db")
	db, err := OpenDB(dbPath)
	if err != nil {
		t.Fatal(err)
	}
	if err := SeedCoffees(db, []byte(`[{"day":1,"name":"One"}]`)); err != nil {
		t.Fatal(err)
	}
	rdb, err := OpenReadDB(dbPath)
	if err != nil {
		t.Fatal(err)
	}
	h, err := NewServer(db, rdb, Options{Limits: testLimits, ClientIPHeader: "X-Test-IP"})
	if err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(h)
	a := newClient(t, srv)
	a.do("POST", "/auth/register", `{"username":"alice","password":"password1"}`, nil)
	var r Recipe
	a.do("POST", "/recipes", `{"name":"V60","method":"V60","ratio":16}`, &r)
	var b Brew
	if s := a.do("POST", "/brews", `{"coffeeId":1,"recipeId":`+itoa(r.ID)+`,"method":"V60","ratio":16}`, &b); s != 201 {
		t.Fatalf("brew: %d", s)
	}
	srv.Close()
	rdb.Close()
	if _, err := db.Exec(`PRAGMA user_version = 9`); err != nil {
		t.Fatal(err)
	}
	db.Close()

	db, err = OpenDB(dbPath)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	var recipeID sql.NullInt64
	if err := db.QueryRow(`SELECT recipe_id FROM brews WHERE id = ?`, b.ID).Scan(&recipeID); err != nil {
		t.Fatal(err)
	}
	if !recipeID.Valid || recipeID.Int64 != r.ID {
		t.Errorf("brew recipe_id = %v, want %d", recipeID, r.ID)
	}
	var fk int
	db.QueryRow(`PRAGMA foreign_keys`).Scan(&fk)
	if fk != 1 {
		t.Errorf("foreign_keys = %d after migrate", fk)
	}
	var notnull int
	db.QueryRow(`SELECT "notnull" FROM pragma_table_info('recipes') WHERE name = 'ratio'`).Scan(&notnull)
	if notnull != 0 {
		t.Error("recipes.ratio is still NOT NULL")
	}
}
