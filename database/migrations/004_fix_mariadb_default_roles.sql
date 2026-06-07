USE feeflow;


SET DEFAULT ROLE feeflow_readonly FOR 'feeflow_reader'@'localhost';
SET DEFAULT ROLE feeflow_app_role FOR 'feeflow_app'@'localhost';
SET DEFAULT ROLE feeflow_admin_role FOR 'feeflow_admin'@'localhost';

FLUSH PRIVILEGES;
