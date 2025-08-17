#!/bin/bash

# =============================================================================
# WAGERKIT - OMNICHAIN BETTING PLATFORM - DEPLOYMENT ORCHESTRATION SCRIPT
# =============================================================================

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
NC='\033[0m' # No Color

# Configuration
PROJECT_NAME="WagerKit - Omnichain Betting Platform"
DEPLOYMENT_LOG="deployment-$(date +%Y%m%d-%H%M%S).log"

# Logging functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1" | tee -a $DEPLOYMENT_LOG
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1" | tee -a $DEPLOYMENT_LOG
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1" | tee -a $DEPLOYMENT_LOG
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1" | tee -a $DEPLOYMENT_LOG
}

log_deploy() {
    echo -e "${MAGENTA}[DEPLOY]${NC} $1" | tee -a $DEPLOYMENT_LOG
}

log_contract() {
    echo -e "${CYAN}[CONTRACT]${NC} $1" | tee -a $DEPLOYMENT_LOG
}

# Check prerequisites
check_prerequisites() {
    log_info "Checking deployment prerequisites..."
    
    # Check if .env file exists
    if [ ! -f ".env" ]; then
        log_error ".env file not found. Copy .env.example to .env and configure it."
        exit 1
    fi
    
    # Source environment variables
    source .env
    
    # Check required environment variables
    local required_vars=(
        "DEPLOYER_PRIVATE_KEY"
        "CHAIN_A_RPC"
        "CHAIN_B_RPC"
    )
    
    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            log_error "Required environment variable $var is not set"
            exit 1
        fi
    done
    
    # Check if deployer private key is not the demo key
    if [ "$DEPLOYER_PRIVATE_KEY" = "0x0000000000000000000000000000000000000000000000000000000000000001" ]; then
        log_error "Please set a real DEPLOYER_PRIVATE_KEY in .env file"
        exit 1
    fi
    
    # Check if contracts directory exists
    if [ ! -d "contracts" ]; then
        log_error "Contracts directory not found"
        exit 1
    fi
    
    log_success "Prerequisites check passed"
}

# Deploy contracts to Sepolia (Chain A)
deploy_contracts_sepolia() {
    log_contract "Deploying contracts to Sepolia (Chain A)..."
    
    cd contracts
    
    # Ensure contracts are compiled
    log_info "Compiling contracts..."
    pnpm run build
    
    # Deploy to Sepolia
    log_deploy "Deploying Chain A contracts to Sepolia..."
    local deploy_output=$(pnpm run deploy:sepolia 2>&1)
    
    # Extract contract addresses from deployment output
    # This would need to be customized based on actual deployment script output
    local bet_executor_a=$(echo "$deploy_output" | grep -o "BetExecutor deployed to: 0x[a-fA-F0-9]\{40\}" | cut -d' ' -f4 || echo "")
    local oapp_a=$(echo "$deploy_output" | grep -o "OAppA deployed to: 0x[a-fA-F0-9]\{40\}" | cut -d' ' -f4 || echo "")
    local payout_manager_a=$(echo "$deploy_output" | grep -o "PayoutManager deployed to: 0x[a-fA-F0-9]\{40\}" | cut -d' ' -f4 || echo "")
    
    cd ..
    
    # Store addresses in temporary file for later use
    cat > .deployment-addresses-sepolia << EOF
CHAIN_A_BET_EXECUTOR=$bet_executor_a
CHAIN_A_OAPP=$oapp_a  
CHAIN_A_PAYOUT_MANAGER=$payout_manager_a
EOF
    
    log_success "Sepolia contracts deployed successfully"
    
    if [ ! -z "$bet_executor_a" ]; then
        log_contract "BetExecutor (Chain A): $bet_executor_a"
    fi
    if [ ! -z "$oapp_a" ]; then
        log_contract "OAppA: $oapp_a"
    fi
    if [ ! -z "$payout_manager_a" ]; then
        log_contract "PayoutManager (Chain A): $payout_manager_a"
    fi
}

# Deploy contracts to Base Sepolia (Chain B)
deploy_contracts_base_sepolia() {
    log_contract "Deploying contracts to Base Sepolia (Chain B)..."
    
    cd contracts
    
    # Deploy to Base Sepolia
    log_deploy "Deploying Chain B contracts to Base Sepolia..."
    local deploy_output=$(pnpm run deploy:base-sepolia 2>&1)
    
    # Extract contract addresses from deployment output
    local hedge_executor_b=$(echo "$deploy_output" | grep -o "HedgeExecutor deployed to: 0x[a-fA-F0-9]\{40\}" | cut -d' ' -f4 || echo "")
    local oapp_b=$(echo "$deploy_output" | grep -o "OAppB deployed to: 0x[a-fA-F0-9]\{40\}" | cut -d' ' -f4 || echo "")
    local recipient_vault_b=$(echo "$deploy_output" | grep -o "RecipientVault deployed to: 0x[a-fA-F0-9]\{40\}" | cut -d' ' -f4 || echo "")
    
    cd ..
    
    # Store addresses in temporary file for later use
    cat > .deployment-addresses-base-sepolia << EOF
CHAIN_B_HEDGE_EXECUTOR=$hedge_executor_b
CHAIN_B_OAPP=$oapp_b
CHAIN_B_RECIPIENT_VAULT=$recipient_vault_b
EOF
    
    log_success "Base Sepolia contracts deployed successfully"
    
    if [ ! -z "$hedge_executor_b" ]; then
        log_contract "HedgeExecutor (Chain B): $hedge_executor_b"
    fi
    if [ ! -z "$oapp_b" ]; then
        log_contract "OAppB: $oapp_b"
    fi
    if [ ! -z "$recipient_vault_b" ]; then
        log_contract "RecipientVault (Chain B): $recipient_vault_b"
    fi
}

# Update environment files with deployed contract addresses
update_environment_files() {
    log_info "Updating environment files with deployed contract addresses..."
    
    # Read deployment addresses
    if [ -f ".deployment-addresses-sepolia" ]; then
        source .deployment-addresses-sepolia
    fi
    
    if [ -f ".deployment-addresses-base-sepolia" ]; then
        source .deployment-addresses-base-sepolia
    fi
    
    # Update root .env file
    log_info "Updating root .env file..."
    
    # Create temporary file with updated values
    cp .env .env.backup
    
    # Update contract addresses in .env
    if [ ! -z "$CHAIN_A_BET_EXECUTOR" ]; then
        sed -i "s/^CHAIN_A_BET_EXECUTOR=.*/CHAIN_A_BET_EXECUTOR=$CHAIN_A_BET_EXECUTOR/" .env
        sed -i "s/^CONTRACT_BET_EXECUTOR_A=.*/CONTRACT_BET_EXECUTOR_A=$CHAIN_A_BET_EXECUTOR/" .env
    fi
    
    if [ ! -z "$CHAIN_A_OAPP" ]; then
        sed -i "s/^CHAIN_A_OAPP=.*/CHAIN_A_OAPP=$CHAIN_A_OAPP/" .env
        sed -i "s/^CONTRACT_OAPP_A=.*/CONTRACT_OAPP_A=$CHAIN_A_OAPP/" .env
    fi
    
    if [ ! -z "$CHAIN_A_PAYOUT_MANAGER" ]; then
        sed -i "s/^CHAIN_A_PAYOUT_MANAGER=.*/CHAIN_A_PAYOUT_MANAGER=$CHAIN_A_PAYOUT_MANAGER/" .env
        sed -i "s/^CONTRACT_PAYOUT_MANAGER_A=.*/CONTRACT_PAYOUT_MANAGER_A=$CHAIN_A_PAYOUT_MANAGER/" .env
    fi
    
    if [ ! -z "$CHAIN_B_HEDGE_EXECUTOR" ]; then
        sed -i "s/^CHAIN_B_HEDGE_EXECUTOR=.*/CHAIN_B_HEDGE_EXECUTOR=$CHAIN_B_HEDGE_EXECUTOR/" .env
        sed -i "s/^CONTRACT_HEDGE_EXECUTOR_B=.*/CONTRACT_HEDGE_EXECUTOR_B=$CHAIN_B_HEDGE_EXECUTOR/" .env
    fi
    
    if [ ! -z "$CHAIN_B_OAPP" ]; then
        sed -i "s/^CHAIN_B_OAPP=.*/CHAIN_B_OAPP=$CHAIN_B_OAPP/" .env
        sed -i "s/^CONTRACT_OAPP_B=.*/CONTRACT_OAPP_B=$CHAIN_B_OAPP/" .env
    fi
    
    if [ ! -z "$CHAIN_B_RECIPIENT_VAULT" ]; then
        sed -i "s/^CHAIN_B_RECIPIENT_VAULT=.*/CHAIN_B_RECIPIENT_VAULT=$CHAIN_B_RECIPIENT_VAULT/" .env
        sed -i "s/^CONTRACT_RECIPIENT_VAULT_B=.*/CONTRACT_RECIPIENT_VAULT_B=$CHAIN_B_RECIPIENT_VAULT/" .env
    fi
    
    # Update agent .env file
    if [ -f "apps/agent/.env" ]; then
        log_info "Updating agent .env file..."
        cp apps/agent/.env apps/agent/.env.backup
        
        if [ ! -z "$CHAIN_A_BET_EXECUTOR" ]; then
            sed -i "s/^CONTRACT_BET_EXECUTOR_A=.*/CONTRACT_BET_EXECUTOR_A=$CHAIN_A_BET_EXECUTOR/" apps/agent/.env
        fi
        if [ ! -z "$CHAIN_A_OAPP" ]; then
            sed -i "s/^CONTRACT_OAPP_A=.*/CONTRACT_OAPP_A=$CHAIN_A_OAPP/" apps/agent/.env
        fi
        if [ ! -z "$CHAIN_A_PAYOUT_MANAGER" ]; then
            sed -i "s/^CONTRACT_PAYOUT_MANAGER_A=.*/CONTRACT_PAYOUT_MANAGER_A=$CHAIN_A_PAYOUT_MANAGER/" apps/agent/.env
        fi
        if [ ! -z "$CHAIN_B_HEDGE_EXECUTOR" ]; then
            sed -i "s/^CONTRACT_HEDGE_EXECUTOR_B=.*/CONTRACT_HEDGE_EXECUTOR_B=$CHAIN_B_HEDGE_EXECUTOR/" apps/agent/.env
        fi
        if [ ! -z "$CHAIN_B_OAPP" ]; then
            sed -i "s/^CONTRACT_OAPP_B=.*/CONTRACT_OAPP_B=$CHAIN_B_OAPP/" apps/agent/.env
        fi
        if [ ! -z "$CHAIN_B_RECIPIENT_VAULT" ]; then
            sed -i "s/^CONTRACT_RECIPIENT_VAULT_B=.*/CONTRACT_RECIPIENT_VAULT_B=$CHAIN_B_RECIPIENT_VAULT/" apps/agent/.env
        fi
    fi
    
    log_success "Environment files updated with contract addresses"
    
    # Clean up temporary files
    rm -f .deployment-addresses-sepolia .deployment-addresses-base-sepolia
}

# Build services for deployment
build_services() {
    log_deploy "Building services for deployment..."
    
    # Build all workspaces
    ./scripts/build.sh all
    
    log_success "Services built successfully"
}

# Verify deployment health
verify_deployment() {
    log_info "Verifying deployment health..."
    
    # Check if contract addresses are set
    source .env
    
    local contracts_ok=true
    
    if [ -z "$CHAIN_A_BET_EXECUTOR" ] || [ "$CHAIN_A_BET_EXECUTOR" = "0x0000000000000000000000000000000000000000" ]; then
        log_warning "Chain A BetExecutor address not set"
        contracts_ok=false
    fi
    
    if [ -z "$CHAIN_B_HEDGE_EXECUTOR" ] || [ "$CHAIN_B_HEDGE_EXECUTOR" = "0x0000000000000000000000000000000000000000" ]; then
        log_warning "Chain B HedgeExecutor address not set"
        contracts_ok=false
    fi
    
    if [ "$contracts_ok" = true ]; then
        log_success "Contract addresses verification passed"
    else
        log_warning "Some contract addresses may not be properly set"
    fi
    
    # Test build artifacts
    if [ -f "apps/agent/dist/index.js" ]; then
        log_success "Agent build artifacts found"
    else
        log_error "Agent build artifacts missing"
    fi
    
    if [ -d "apps/web/.next" ]; then
        log_success "Web app build artifacts found"
    else
        log_error "Web app build artifacts missing"
    fi
    
    log_success "Deployment verification completed"
}

# Generate deployment summary
generate_deployment_summary() {
    log_info "Generating deployment summary..."
    
    local summary_file="deployment-summary-$(date +%Y%m%d-%H%M%S).md"
    
    cat > $summary_file << EOF
# Deployment Summary - WagerKit Omnichain Betting Platform

**Deployment Date:** $(date)
**Environment:** Testnet (Sepolia + Base Sepolia)
**Version:** $(git describe --tags --always 2>/dev/null || echo "unknown")

## Contract Deployments

### Chain A (Sepolia)
EOF

    source .env 2>/dev/null || true
    
    if [ ! -z "$CHAIN_A_BET_EXECUTOR" ] && [ "$CHAIN_A_BET_EXECUTOR" != "0x0000000000000000000000000000000000000000" ]; then
        echo "- **BetExecutor:** [\`$CHAIN_A_BET_EXECUTOR\`](https://sepolia.etherscan.io/address/$CHAIN_A_BET_EXECUTOR)" >> $summary_file
    fi
    
    if [ ! -z "$CHAIN_A_OAPP" ] && [ "$CHAIN_A_OAPP" != "0x0000000000000000000000000000000000000000" ]; then
        echo "- **OAppA:** [\`$CHAIN_A_OAPP\`](https://sepolia.etherscan.io/address/$CHAIN_A_OAPP)" >> $summary_file
    fi
    
    if [ ! -z "$CHAIN_A_PAYOUT_MANAGER" ] && [ "$CHAIN_A_PAYOUT_MANAGER" != "0x0000000000000000000000000000000000000000" ]; then
        echo "- **PayoutManager:** [\`$CHAIN_A_PAYOUT_MANAGER\`](https://sepolia.etherscan.io/address/$CHAIN_A_PAYOUT_MANAGER)" >> $summary_file
    fi
    
    cat >> $summary_file << EOF

### Chain B (Base Sepolia)
EOF
    
    if [ ! -z "$CHAIN_B_HEDGE_EXECUTOR" ] && [ "$CHAIN_B_HEDGE_EXECUTOR" != "0x0000000000000000000000000000000000000000" ]; then
        echo "- **HedgeExecutor:** [\`$CHAIN_B_HEDGE_EXECUTOR\`](https://base-sepolia.blockscout.com/address/$CHAIN_B_HEDGE_EXECUTOR)" >> $summary_file
    fi
    
    if [ ! -z "$CHAIN_B_OAPP" ] && [ "$CHAIN_B_OAPP" != "0x0000000000000000000000000000000000000000" ]; then
        echo "- **OAppB:** [\`$CHAIN_B_OAPP\`](https://base-sepolia.blockscout.com/address/$CHAIN_B_OAPP)" >> $summary_file
    fi
    
    if [ ! -z "$CHAIN_B_RECIPIENT_VAULT" ] && [ "$CHAIN_B_RECIPIENT_VAULT" != "0x0000000000000000000000000000000000000000" ]; then
        echo "- **RecipientVault:** [\`$CHAIN_B_RECIPIENT_VAULT\`](https://base-sepolia.blockscout.com/address/$CHAIN_B_RECIPIENT_VAULT)" >> $summary_file
    fi
    
    cat >> $summary_file << EOF

## Service Endpoints

- **Backend Agent:** http://localhost:3001
- **Frontend Web App:** http://localhost:3000
- **Health Check:** http://localhost:3001/health

## Next Steps

1. Start services: \`pnpm dev\`
2. Run demo: \`pnpm demo\`
3. Test functionality via web interface
4. Monitor logs for any issues

## Configuration Files Updated

- Root \`.env\` file
- \`apps/agent/.env\` file

## Deployment Log

See: \`$DEPLOYMENT_LOG\`
EOF
    
    log_success "Deployment summary generated: $summary_file"
}

# Main deployment function
main() {
    local command=${1:-"full"}
    
    echo | tee -a $DEPLOYMENT_LOG
    log_info "==========================================" | tee -a $DEPLOYMENT_LOG
    log_info "Deploying $PROJECT_NAME" | tee -a $DEPLOYMENT_LOG
    log_info "==========================================" | tee -a $DEPLOYMENT_LOG
    echo | tee -a $DEPLOYMENT_LOG
    
    case $command in
        "full")
            check_prerequisites
            deploy_contracts_sepolia
            deploy_contracts_base_sepolia
            update_environment_files
            build_services
            verify_deployment
            generate_deployment_summary
            
            echo | tee -a $DEPLOYMENT_LOG
            log_success "==========================================" | tee -a $DEPLOYMENT_LOG
            log_success "Deployment completed successfully!" | tee -a $DEPLOYMENT_LOG
            log_success "==========================================" | tee -a $DEPLOYMENT_LOG
            log_success "Deployment log: $DEPLOYMENT_LOG" | tee -a $DEPLOYMENT_LOG
            log_success "Next step: Run 'pnpm dev' to start services" | tee -a $DEPLOYMENT_LOG
            echo | tee -a $DEPLOYMENT_LOG
            ;;
        "contracts")
            check_prerequisites
            deploy_contracts_sepolia
            deploy_contracts_base_sepolia
            update_environment_files
            ;;
        "services")
            build_services
            ;;
        "verify")
            verify_deployment
            ;;
        "summary")
            generate_deployment_summary
            ;;
        "help"|"-h"|"--help")
            echo "Usage: $0 [command]"
            echo
            echo "Commands:"
            echo "  full       Full deployment (contracts + services) (default)"
            echo "  contracts  Deploy contracts only"
            echo "  services   Build services only"
            echo "  verify     Verify deployment health"
            echo "  summary    Generate deployment summary"
            echo "  help       Show this help message"
            echo
            ;;
        *)
            log_error "Unknown command: $command"
            main "help"
            exit 1
            ;;
    esac
}

# Run main function
main "$@"