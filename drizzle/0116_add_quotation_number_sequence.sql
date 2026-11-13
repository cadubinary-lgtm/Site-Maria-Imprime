ALTER TABLE companySettings ADD COLUMN nextQuotationNumber INT NOT NULL DEFAULT 1001;

CREATE TEMPORARY TABLE quotation_number_map (
  id BIGINT PRIMARY KEY,
  new_number VARCHAR(50) NOT NULL UNIQUE
);

INSERT INTO quotation_number_map (id, new_number)
SELECT id, CONCAT('ORC-', LPAD(ROW_NUMBER() OVER (ORDER BY createdAt ASC, id ASC) + 1000, 4, '0'))
FROM quotations;

UPDATE quotations q
JOIN quotation_number_map m ON m.id = q.id
SET q.quotationNumber = m.new_number;

UPDATE companySettings
SET nextQuotationNumber = COALESCE(
  (SELECT MAX(CAST(SUBSTRING(quotationNumber, 5) AS UNSIGNED)) + 1 FROM quotations),
  1001
)
WHERE id = 1;

DROP TEMPORARY TABLE quotation_number_map;
