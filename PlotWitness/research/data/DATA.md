# PlotWitness Data

Compare two sets of correct and incorrect answers across a large CSV. Python 3.10+ and its built-in SQLite library are enough. Keep your database in a private working folder. The browser only needs an aggregate report.

## Try it in three steps

1. Extract [PlotWitness Data](https://nabilalharethi.github.io/plotwitness/PlotWitness-Data.zip). Open a terminal in that folder.
2. Run these commands. On Windows replace `python3` with `py`.

```sh
python3 pairs.py load sample.csv demo
python3 pairs.py report demo results.json
```

3. Open `atlas.html` in a browser. Choose **Database → Open report** and select `results.json`. The 1,024 recorded mT0-small cases compare layouts 1 and 4 across 16 languages. Select a row to inspect the losses and gains.

## Add a run

Use UTF-8 CSV with this header. The last column is optional. Every case must occur once per run. Use the same question identifier across related cases. Use 1 for right and 0 for wrong. Labels and identifiers are case-sensitive after trimming surrounding whitespace. Each may contain 1–120 printable characters.

```csv
case,question,before,after,segment
e001,q1,1,0,English
s001,q1,0,1,Swedish
```

```sh
python3 pairs.py load my-pairs.csv replication
python3 pairs.py list
python3 pairs.py report replication second.json
```

Each load streams batches of 4,096 rows into `pairs.sqlite3` in the working directory. Imports are atomic. A duplicate case, malformed score or previously used run name aborts the load. Report creation refuses to overwrite an existing file. Select a different database with `python3 pairs.py --db private.sqlite3 list` and use the same option before each subcommand. SQLite needs free disk space for the raw rows, indexes, journal and temporary files. Use local files from trusted sources.

The report includes the run name, number of distinct questions and the four outcome counts per segment. Names and small counts may be sensitive. Use broad groups and review the file before sharing. The database retains case and question IDs. Keep it outside shared or synced folders. Delete the database when the runs are no longer needed.

The viewer accepts up to 10,000 segments and 8 MB per report. The query searches segment names. Percentage changes are case-weighted. A switch means correctness changed. These totals cannot recover the within-question pairing needed for uncertainty intervals. Use the **Uncertainty** tab for smaller raw tables. A difference between groups does not establish a cause.
