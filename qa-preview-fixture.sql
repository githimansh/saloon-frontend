-- Only after a successful smoke.mjs run against a fresh local QA database.
\set ON_ERROR_STOP on
BEGIN;
DO $$
BEGIN
    IF current_database() !~ '^qa_ready_[a-z0-9_]+$'
       OR inet_server_port() IS DISTINCT FROM 55483
       OR inet_server_addr() IS DISTINCT FROM inet '127.0.0.1'
       OR NOT EXISTS (SELECT 1 FROM salons WHERE id=1 AND name='Test Studio')
       OR (SELECT count(*) FROM services WHERE salon_id=1) <> 3
       OR (SELECT count(*) FROM staff WHERE salon_id=1) <> 1
       OR EXISTS (SELECT FROM invoices WHERE salon_id=1 AND paid<total)
    THEN RAISE EXCEPTION 'Fresh localhost smoke fixture required';
    END IF;
END $$;
INSERT INTO services(salon_id,name,price)
SELECT 1,'Load service '||i,10 FROM generate_series(1,498) i;
INSERT INTO staff(salon_id,full_name,mobile_number,joining_date)
SELECT 1,'Load staff '||i,(8000000000+i)::text,current_date FROM generate_series(1,500) i;
INSERT INTO invoices(salon_id,number,request_id,customer,discount,net,gst,total,paid)
SELECT 1,'LOAD-'||i,gen_random_uuid(),'Example',0,10,0,10,0 FROM generate_series(1,51) i;
COMMIT;
