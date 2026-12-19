-- A small company database, used in the R2RML lessons.

CREATE TABLE department (
    dept_id INTEGER PRIMARY KEY,
    name    TEXT NOT NULL,
    city    TEXT
);
INSERT INTO department VALUES
    (10, 'Research',        'Oslo'),
    (20, 'Sales',           NULL),
    (30, 'Human Resources', 'Bergen');

CREATE TABLE employee (
    emp_id     INTEGER PRIMARY KEY,
    first_name TEXT NOT NULL,
    last_name  TEXT NOT NULL,
    email      TEXT,
    dept_id    INTEGER REFERENCES department (dept_id),
    manager_id INTEGER REFERENCES employee (emp_id),
    hired      TEXT,           -- a date, stored as text: '2019-03-01'
    salary     DECIMAL(10, 2),
    active     BOOLEAN,
    homepage   TEXT
);
INSERT INTO employee VALUES
    (1, 'Ada', 'Lovelace', 'ada@example.com', 10, NULL, '2019-03-01', 5200.50, 1, 'https://ada.example.com/'),
    (2, 'Bo',  'Ek',       NULL,              20, 1,    '2021-11-15', 4100.00, 1, NULL),
    (3, 'Åsa', 'Nyström',  'asa@example.com', 10, 1,    '2020-01-07', 4800.00, 0, NULL);

CREATE TABLE project (
    proj_id TEXT PRIMARY KEY,
    title   TEXT NOT NULL
);
INSERT INTO project VALUES
    ('P-1', 'Data catalogue'),
    ('P-2', 'Web shop');

CREATE TABLE assignment (
    emp_id  INTEGER REFERENCES employee (emp_id),
    proj_id TEXT REFERENCES project (proj_id),
    role    TEXT
);
INSERT INTO assignment VALUES
    (1, 'P-1', 'lead'),
    (1, 'P-2', 'analyst'),
    (3, 'P-1', 'analyst'),
    (2, 'P-2', 'lead');
