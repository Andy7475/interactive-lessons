-- A small web shop database, used in the capstone.

CREATE TABLE customer (
    cust_id INTEGER PRIMARY KEY,
    name    TEXT NOT NULL,
    email   TEXT,
    joined  TEXT            -- a date, stored as text
);
INSERT INTO customer VALUES
    (1, 'Ingrid Berg', 'ingrid@example.com', '2023-04-02'),
    (2, 'Lars Holm',   NULL,                 '2024-11-30'),
    (3, 'Mia Wong',    'mia@example',        NULL);

CREATE TABLE orders (
    order_id TEXT PRIMARY KEY,
    cust_id  INTEGER,       -- refers to customer, but the database does not check it
    ordered  TEXT,          -- a date, stored as text
    status   TEXT,
    total    DECIMAL(10, 2)
);
INSERT INTO orders VALUES
    ('A-100', 1, '2025-01-10', 'shipped',  120.00),
    ('A-101', 1, '2025-02-01', 'open',      35.50),
    ('A-102', 2, '2025-02-03', 'canceled',  -5.00),
    ('A-103', 4, '2025-03-01', 'open',      60.00);
