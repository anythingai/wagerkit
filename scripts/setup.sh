#!/bin/bash

# =============================================================================
# WAGERKIT - OMNICHAIN BETTING PLATFORM - PROJECT SETUP SCRIPT
# =============================================================================

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Project info
PROJECT_NAME="WagerKit - Omnichain Betting Platform"
PROJECT_VERSION="1.0.0"

# Logging functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if command exists
check_command() {
    if ! command -v $1 &> /dev/null; then
        log_error "$1 is not installed. Please install it first."
        return 1
    fi
    return 0
}

# Check Node.js version
check_node_version() {
    local required_version="18.0.0"
    local current_version=$(node -v | sed 's/v//')
    
    if [[ "$(printf '%s\n' "$required_version" "$current_version" | sort -V | head -n1)" != "$required_version" ]]; then
        log_error "Node.js version $current_version is too old. Required: $required_version+"
        return 1
    fi
    
    log_success "Node.js version $current_version is compatible"
    return 0
}

# Check pnpm version
check_pnpm_version() {
    local required_version="8.0.0"
    local current_version=$(pnpm -v)
    
    if [[ "$(printf '%s\n' "$required_version" "$current_version" | sort -V | head -n1)" != "$required_version" ]]; then
        log_error "pnpm version $current_version is too old. Required: $required_version+"
        return 1
    fi
    
    log_success "pnpm version $current_version is compatible"
    return 0
}

# Setup environment files
setup_env_files() {
    log_info "Setting up environment files..."
    
    # Root .env file
    if [ ! -f ".env" ]; then
        cp .env.example .env
        log_success "Created root .env file from .env.example"
    else
        log_warning "Root .env file already exists, skipping..."
    fi
    
    # Web app .env file
    if [ ! -f "apps/web/.env.local" ]; then
        if [ ! -f "apps/web/.env.example" ]; then
            log_info "Creating web app .env.example..."
            cat > apps/web/.env.example << 'EOF'
# Frontend Environment Configuration
NEXT_PUBLIC_AGENT_BASE_URL=http://localhost:3001
NEXT_PUBLIC_API_TIMEOUT=30000
NEXT_PUBLIC_CHAIN_A_EXPLORER=https://sepolia.etherscan.io
NEXT_PUBLIC_CHAIN_B_EXPLORER=https://base-sepolia.blockscout.com
NEXT_PUBLIC_APP_ENV=development
NEXT_PUBLIC_ENABLE_DEBUG=true
NEXT_PUBLIC_MOCK_MODE=true
NEXT_PUBLIC_CHAIN_A_ID=11155111
NEXT_PUBLIC_CHAIN_B_ID=84532
NEXT_PUBLIC_CHAIN_A_NAME=Sepolia
NEXT_PUBLIC_CHAIN_B_NAME=Base Sepolia
NODE_ENV=development
EOF
        fi
        cp apps/web/.env.example apps/web/.env.local
        log_success "Created web app .env.local file"
    else
        log_warning "Web app .env.local file already exists, skipping..."
    fi
    
    # Agent .env file
    if [ ! -f "apps/agent/.env" ]; then
        if [ ! -f "apps/agent/.env.example" ]; then
            log_info "Creating agent .env.example..."
            cat > apps/agent/.env.example << 'EOF'
# Backend Agent Environment Configuration
NODE_ENV=development
LOG_LEVEL=info
PORT=3001
DEMO_PRIVATE_KEY=0x0000000000000000000000000000000000000000000000000000000000000001
CHAIN_A_RPC=https://eth-sepolia.g.alchemy.com/v2/demo
CHAIN_A_CHAIN_ID=11155111
CHAIN_B_RPC=https://sepolia.base.org
CHAIN_B_CHAIN_ID=84532
ENABLE_MOCK_MODE=true
EOF
        fi
        cp apps/agent/.env.example apps/agent/.env
        log_success "Created agent .env file"
    else
        log_warning "Agent .env file already exists, skipping..."
    fi
    
    # Contracts .env file
    if [ ! -f "contracts/.env" ]; then
        if [ ! -f "contracts/.env.example" ]; then
            log_info "Creating contracts .env.example..."
            cat > contracts/.env.example << 'EOF'
# Smart Contracts Environment Configuration
DEPLOYER_PRIVATE_KEY=
SEPOLIA_RPC_URL=
BASE_SEPOLIA_RPC_URL=
ETHERSCAN_API_KEY=
REPORT_GAS=false
COINMARKETCAP_API_KEY=
EOF
        fi
        cp contracts/.env.example contracts/.env
        log_success "Created contracts .env file"
    else
        log_warning "Contracts .env file already exists, skipping..."
    fi
}

# Install dependencies
install_dependencies() {
    log_info "Installing project dependencies..."
    
    # Install root dependencies
    log_info "Installing root dependencies..."
    pnpm install
    
    log_success "All dependencies installed successfully"
}

# Setup git hooks
setup_git_hooks() {
    if [ -d ".git" ]; then
        log_info "Setting up git hooks..."
        
        # Install husky if not already done
        if [ ! -d ".husky" ]; then
            npx husky-init
        fi
        
        # Create pre-commit hook
        cat > .husky/pre-commit << 'EOF'
#!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

echo "Running pre-commit checks..."

# Run linting
pnpm run lint

# Run type checking
pnpm run typecheck

# Run tests
pnpm run test

echo "Pre-commit checks passed!"
EOF
        
        chmod +x .husky/pre-commit
        log_success "Git hooks configured"
    else
        log_warning "Not a git repository, skipping git hooks setup"
    fi
}

# Validate setup
validate_setup() {
    log_info "Validating project setup..."
    
    # Check if all workspaces can be built
    log_info "Building all workspaces..."
    
    # Build contracts
    if pnpm --filter @wagerkit/contracts run build; then
        log_success "Contracts built successfully"
    else
        log_error "Failed to build contracts"
        return 1
    fi
    
    # Build agent
    if pnpm --filter @wagerkit/agent run build; then
        log_success "Agent built successfully"
    else
        log_error "Failed to build agent"
        return 1
    fi
    
    # Build web app
    if pnpm --filter @wagerkit/web run build; then
        log_success "Web app built successfully"
    else
        log_error "Failed to build web app"
        return 1
    fi
    
    log_success "All workspaces validated successfully"
}

# Create additional configuration files
create_config_files() {
    log_info "Creating additional configuration files..."
    
    # Create .gitignore if not exists
    if [ ! -f ".gitignore" ]; then
        cat > .gitignore << 'EOF'
# Dependencies
node_modules/
.pnp
.pnp.js

# Environment variables
.env
.env.local
.env.development.local
.env.test.local
.env.production.local

# Production builds
dist/
build/
.next/

# Runtime data
pids
*.pid
*.seed
*.pid.lock

# Coverage directory used by tools like istanbul
coverage/
*.lcov

# Logs
logs
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*
lerna-debug.log*

# OS generated files
.DS_Store
.DS_Store?
._*
.Spotlight-V100
.Trashes
ehthumbs.db
Thumbs.db

# IDE files
.vscode/
.idea/
*.swp
*.swo

# Hardhat files
cache/
artifacts/
typechain-types/

# Temporary folders
tmp/
temp/
EOF
        log_success "Created .gitignore file"
    fi
    
    # Create prettier config if not exists
    if [ ! -f ".prettierrc" ]; then
        cat > .prettierrc << 'EOF'
{
  "semi": true,
  "trailingComma": "es5",
  "singleQuote": true,
  "printWidth": 100,
  "tabWidth": 2,
  "useTabs": false
}
EOF
        log_success "Created .prettierrc file"
    fi
    
    # Create prettier ignore if not exists
    if [ ! -f ".prettierignore" ]; then
        cat > .prettierignore << 'EOF'
node_modules
.next
dist
build
coverage
artifacts
typechain-types
cache
*.log
EOF
        log_success "Created .prettierignore file"
    fi
}

# Main setup function
main() {
    echo
    log_info "=========================================="
    log_info "Setting up $PROJECT_NAME v$PROJECT_VERSION"
    log_info "=========================================="
    echo
    
    # Check prerequisites
    log_info "Checking prerequisites..."
    check_command "node" || exit 1
    check_command "pnpm" || exit 1
    check_node_version || exit 1
    check_pnpm_version || exit 1
    
    # Setup project
    setup_env_files
    create_config_files
    install_dependencies
    setup_git_hooks
    validate_setup
    
    echo
    log_success "=========================================="
    log_success "Setup completed successfully!"
    log_success "=========================================="
    echo
    log_info "Next steps:"
    log_info "1. Update .env files with your API keys and private keys"
    log_info "2. Deploy contracts: pnpm contracts:deploy:sepolia && pnpm contracts:deploy:base-sepolia"
    log_info "3. Update contract addresses in .env files"
    log_info "4. Start development: pnpm dev"
    echo
    log_info "For more information, see README.md"
    echo
}

# Run main function
main "$@"