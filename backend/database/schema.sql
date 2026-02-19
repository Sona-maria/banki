CREATE DATABASE IF NOT EXISTS miniproject_main;
USE miniproject_main;

-- Table for tracking login history
CREATE TABLE IF NOT EXISTS Login_user (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_name VARCHAR(255),
    mail_id VARCHAR(255),
    employee_code VARCHAR(50),
    role VARCHAR(50),
    login_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table for account details
CREATE TABLE IF NOT EXISTS ACCOUNT (
    id VARCHAR(50) PRIMARY KEY,
    account_no VARCHAR(50),
    account_holder_name VARCHAR(255),
    risk_score INT DEFAULT 0,
    account_type VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table for transactions
CREATE TABLE IF NOT EXISTS TRANSACTIONS (
    transaction_id VARCHAR(50) PRIMARY KEY,
    account_id VARCHAR(50),
    account_holder VARCHAR(255),
    transaction_date VARCHAR(50), -- Storing as string to match CSV format, can be parsed later
    transaction_type VARCHAR(50),
    amount DECIMAL(15, 2),
    account_balance DECIMAL(15, 2),
    merchant_id VARCHAR(50),
    location VARCHAR(255),
    sender_name VARCHAR(255),
    sender_id VARCHAR(50),
    sender_account_no VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (account_id) REFERENCES ACCOUNT(id)
);



