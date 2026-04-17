#![no_std]
use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short, token, Address, Env,
};

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Position(u32),
    PositionCount,
    NativeToken,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct Position {
    pub staker: Address,
    pub amount: i128,
    pub lock_period: u32, // in days
    pub staked_at: u64,   // timestamp
    pub claimed_yield: i128,
    pub active: bool,
}

#[contract]
pub struct StakingContract;

#[contractimpl]
impl StakingContract {
    /// Initialize the contract with the native token address (XLM)
    pub fn init(e: Env, native_token: Address) {
        if e.storage().instance().has(&DataKey::NativeToken) {
            panic!("Already initialized");
        }
        e.storage().instance().set(&DataKey::NativeToken, &native_token);
        e.storage().instance().set(&DataKey::PositionCount, &0u32);
    }

    pub fn stake(e: Env, staker: Address, amount: i128, lock_period: u32) -> u32 {
        staker.require_auth();

        if amount <= 0 {
            panic!("Amount must be positive");
        }

        let native_token: Address = e
            .storage()
            .instance()
            .get(&DataKey::NativeToken)
            .expect("Not initialized");
        
        // Transfer XLM from staker to contract
        let client = token::Client::new(&e, &native_token);
        client.transfer(&staker, &e.current_contract_address(), &amount);

        let mut count: u32 = e.storage().instance().get(&DataKey::PositionCount).unwrap();
        count += 1;

        let position = Position {
            staker: staker.clone(),
            amount,
            lock_period,
            staked_at: e.ledger().timestamp(),
            claimed_yield: 0,
            active: true,
        };

        e.storage().persistent().set(&DataKey::Position(count), &position);
        e.storage().instance().set(&DataKey::PositionCount, &count);

        // Emit stake event
        e.events().publish(
            (symbol_short!("stake"), staker),
            (count, amount, lock_period),
        );

        count
    }

    pub fn claim_yield(e: Env, staker: Address, position_id: u32) -> i128 {
        staker.require_auth();

        let mut position: Position = e
            .storage()
            .persistent()
            .get(&DataKey::Position(position_id))
            .expect("Position not found");

        if !position.active || position.staker != staker {
            panic!("Invalid position");
        }

        let yield_to_claim = calculate_yield(&e, &position);
        let actual_claim = yield_to_claim - position.claimed_yield;

        if actual_claim <= 0 {
            return 0;
        }

        let native_token: Address = e
            .storage()
            .instance()
            .get(&DataKey::NativeToken)
            .expect("Not initialized");
        
        let client = token::Client::new(&e, &native_token);
        client.transfer(&e.current_contract_address(), &staker, &actual_claim);

        position.claimed_yield += actual_claim;
        e.storage().persistent().set(&DataKey::Position(position_id), &position);

        e.events().publish(
            (symbol_short!("claim"), staker),
            (position_id, actual_claim),
        );

        actual_claim
    }

    pub fn unstake(e: Env, staker: Address, position_id: u32) {
        staker.require_auth();

        let mut position: Position = e
            .storage()
            .persistent()
            .get(&DataKey::Position(position_id))
            .expect("Position not found");

        if !position.active || position.staker != staker {
            panic!("Invalid position");
        }

        let current_time = e.ledger().timestamp();
        let unlock_time = position.staked_at + (position.lock_period as u64 * 86400);

        if current_time < unlock_time {
            panic!("Position is still locked");
        }

        let yield_to_claim = calculate_yield(&e, &position);
        let remaining_yield = yield_to_claim - position.claimed_yield;
        let total_to_return = position.amount + remaining_yield;

        let native_token: Address = e
            .storage()
            .instance()
            .get(&DataKey::NativeToken)
            .expect("Not initialized");
        
        let client = token::Client::new(&e, &native_token);
        client.transfer(&e.current_contract_address(), &staker, &total_to_return);

        position.active = false;
        e.storage().persistent().set(&DataKey::Position(position_id), &position);

        e.events().publish(
            (symbol_short!("unstake"), staker),
            (position_id, total_to_return),
        );
    }

    pub fn emergency_withdraw(e: Env, staker: Address, position_id: u32) {
        staker.require_auth();

        let mut position: Position = e
            .storage()
            .persistent()
            .get(&DataKey::Position(position_id))
            .expect("Position not found");

        if !position.active || position.staker != staker {
            panic!("Invalid position");
        }

        // Return only the initial amount, no yield.
        let amount_to_return = position.amount;

        let native_token: Address = e
            .storage()
            .instance()
            .get(&DataKey::NativeToken)
            .expect("Not initialized");
        
        let client = token::Client::new(&e, &native_token);
        client.transfer(&e.current_contract_address(), &staker, &amount_to_return);

        position.active = false;
        e.storage().persistent().set(&DataKey::Position(position_id), &position);

        e.events().publish(
            (symbol_short!("emergency"), staker),
            (position_id, amount_to_return),
        );
    }

    pub fn get_position(e: Env, position_id: u32) -> Option<Position> {
        e.storage().persistent().get(&DataKey::Position(position_id))
    }
}

fn calculate_yield(e: &Env, position: &Position) -> i128 {
    let current_time = e.ledger().timestamp();
    let duration = current_time.saturating_sub(position.staked_at);
    
    // Duration in days (approximate)
    let days = (duration / 86400) as i128;
    
    let apy_bps = match position.lock_period {
        0..=7 => 500,  // 5%
        8..=30 => 800, // 8%
        _ => 1200,     // 12%
    };

    // Amount * (APY / 10000) * (days / 365)
    // To maintain precision with stroops (7 decimals) and integer math:
    // (Amount * apy_bps * days) / (10000 * 365)
    (position.amount * apy_bps * days) / 3650000
}
