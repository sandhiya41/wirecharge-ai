*** Settings ***
Documentation     WireCharge AI End-to-End API & Business Logic Verification Suite
Library           WireChargeApiLibrary.py    http://127.0.0.1:4000

*** Test Cases ***
User Registration And Authentication
    ${email}=    Register Unique User    Robot QA Engineer
    Should Contain    ${email}    @wirecharge.ai

EV Registration And Hardware Compatibility Enforcement
    ${label}=    Register EV    conventional_only
    Should Be Equal As Strings    ${label}    Conventional charging only
    Verify Incompatible Dynamic Blocked

Dynamic Wireless Charging Session Lifecycle
    Upgrade EV To Dynamic And Charge

AI Consumption Prediction Integration
    Verify AI Prediction

Admin Overview And Infrastructure Access
    Login Admin
    Verify Admin Overview
