#!/bin/bash

# =============================================================================
# WAGERKIT - OMNICHAIN BETTING PLATFORM - PRODUCTION BUILD SCRIPT
# =============================================================================

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Configuration
PROJECT_NAME="WagerKit - Omnichain Betting Platform"
BUILD_DIR="dist"
TIMESTAMP=$(date +"%Y%m%d-%H%M%S")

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

log_build() {
    echo -e "${CYAN}[BUILD]${NC} $1"
}

# Check if command exists
check_command() {
    if ! command -v $1 &> /dev/null; then
        log_error "$1 is not installed. Please install it first."
        return 1
    fi
    return 0
}

# Clean previous builds
clean_builds() {
    log_info "Cleaning previous builds..."
    
    # Clean root dist directory
    rm -rf $BUILD_DIR
    
    # Clean workspace build directories
    pnpm run clean --recursive --parallel || true
    
    log_success "Build directories cleaned"
}

# Run quality gates
run_quality_gates() {
    local skip_tests=${1:-false}
    
    log_info "Running quality gates..."
    
    # Type checking
    log_build "Running TypeScript type checking..."
    if pnpm run typecheck; then
        log_success "✓ Type checking passed"
    else
        log_error "✗ Type checking failed"
        exit 1
    fi
    
    # Linting
    log_build "Running code linting..."
    if pnpm run lint; then
        log_success "✓ Linting passed"
    else
        log_error "✗ Linting failed"
        exit 1
    fi
    
    # Code formatting check
    log_build "Checking code formatting..."
    if pnpm run format:check; then
        log_success "✓ Code formatting is correct"
    else
        log_warning "Code formatting issues found. Run 'pnpm run format' to fix."
    fi
    
    # Tests (optional)
    if [ "$skip_tests" != "true" ]; then
        log_build "Running tests..."
        if pnpm run test; then
            log_success "✓ All tests passed"
        else
            log_error "✗ Tests failed"
            exit 1
        fi
    else
        log_warning "Skipping tests as requested"
    fi
}

# Build smart contracts
build_contracts() {
    log_build "Building smart contracts..."
    
    cd contracts
    
    # Clean previous artifacts
    rm -rf artifacts cache typechain-types
    
    # Compile contracts
    if pnpm run build; then
        log_success "✓ Smart contracts compiled successfully"
    else
        log_error "✗ Smart contracts compilation failed"
        exit 1
    fi
    
    # Run contract tests
    log_build "Running contract tests..."
    if pnpm run test; then
        log_success "✓ Contract tests passed"
    else
        log_error "✗ Contract tests failed"
        exit 1
    fi
    
    # Generate contract size report
    if command -v hardhat &> /dev/null; then
        log_build "Generating contract size report..."
        npx hardhat size-contracts > ../build-reports/contract-sizes-$TIMESTAMP.txt || true
    fi
    
    cd ..
}

# Build backend agent
build_agent() {
    log_build "Building backend agent service..."
    
    cd apps/agent
    
    # Clean previous build
    rm -rf dist
    
    # Build TypeScript
    if pnpm run build; then
        log_success "✓ Backend agent built successfully"
    else
        log_error "✗ Backend agent build failed"
        exit 1
    fi
    
    # Run agent tests
    log_build "Running agent tests..."
    if pnpm run test; then
        log_success "✓ Agent tests passed"
    else
        log_error "✗ Agent tests failed"
        exit 1
    fi
    
    cd ../..
}

# Build frontend web app
build_web() {
    log_build "Building frontend web application..."
    
    cd apps/web
    
    # Clean previous build
    rm -rf .next build
    
    # Set production environment
    export NODE_ENV=production
    
    # Build Next.js app
    if pnpm run build; then
        log_success "✓ Frontend web app built successfully"
    else
        log_error "✗ Frontend web app build failed"
        exit 1
    fi
    
    # Run web app tests
    log_build "Running web app tests..."
    if pnpm run test; then
        log_success "✓ Web app tests passed"
    else
        log_error "✗ Web app tests failed"
        exit 1
    fi
    
    cd ../..
}

# Create production bundle
create_bundle() {
    log_build "Creating production bundle..."
    
    # Create build directory structure
    mkdir -p $BUILD_DIR/{contracts,agent,web}
    mkdir -p build-reports
    
    # Copy contract artifacts
    log_info "Bundling smart contracts..."
    cp -r contracts/artifacts $BUILD_DIR/contracts/
    cp -r contracts/typechain-types $BUILD_DIR/contracts/
    cp contracts/hardhat.config.ts $BUILD_DIR/contracts/
    cp contracts/package.json $BUILD_DIR/contracts/
    
    # Copy agent build
    log_info "Bundling backend agent..."
    cp -r apps/agent/dist $BUILD_DIR/agent/
    cp apps/agent/package.json $BUILD_DIR/agent/
    cp apps/agent/.env.example $BUILD_DIR/agent/
    
    # Copy web build
    log_info "Bundling frontend web app..."
    cp -r apps/web/.next $BUILD_DIR/web/
    cp -r apps/web/public $BUILD_DIR/web/ || true
    cp apps/web/package.json $BUILD_DIR/web/
    cp apps/web/next.config.js $BUILD_DIR/web/
    
    # Copy root configuration
    log_info "Bundling root configuration..."
    cp package.json $BUILD_DIR/
    cp pnpm-workspace.yaml $BUILD_DIR/
    cp .env.example $BUILD_DIR/
    cp README.md $BUILD_DIR/ || true
    
    # Create deployment scripts
    create_deployment_scripts
    
    log_success "Production bundle created in $BUILD_DIR/"
}

# Create deployment scripts for production bundle
create_deployment_scripts() {
    log_info "Creating deployment scripts..."
    
    # Create production start script
    cat > $BUILD_DIR/start.sh << 'EOF'
#!/bin/bash
# Production start script for WagerKit Omnichain Betting Platform

set -e

echo "Starting WagerKit Omnichain Betting Platform..."

# Check if PM2 is available
if command -v pm2 &> /dev/null; then
    echo "Starting with PM2 process manager..."
    
    # Start agent service
    cd agent
    pm2 start dist/index.js --name "wagerkit-agent"
    cd ..
    
    # Start web service
    cd web
    pm2 start "pnpm start" --name "wagerkit-web"
    cd ..
    
    pm2 list
    echo "Services started with PM2. Use 'pm2 logs' to view logs."
else
    echo "Starting with direct execution..."
    
    # Start agent in background
    cd agent
    node dist/index.js &
    echo $! > agent.pid
    cd ..
    
    # Start web in background
    cd web
    pnpm start &
    echo $! > web.pid
    cd ..
    
    echo "Services started. PIDs saved to *.pid files."
fi
EOF
    
    # Create production stop script
    cat > $BUILD_DIR/stop.sh << 'EOF'
#!/bin/bash
# Production stop script for WagerKit Omnichain Betting Platform

echo "Stopping WagerKit Omnichain Betting Platform..."

if command -v pm2 &> /dev/null; then
    pm2 stop wagerkit-agent wagerkit-web
    pm2 delete wagerkit-agent wagerkit-web
else
    # Kill processes by PID
    if [ -f agent/agent.pid ]; then
        kill $(cat agent/agent.pid) || true
        rm agent/agent.pid
    fi
    
    if [ -f web/web.pid ]; then
        kill $(cat web/web.pid) || true
        rm web/web.pid
    fi
fi

echo "Services stopped."
EOF
    
    # Make scripts executable
    chmod +x $BUILD_DIR/start.sh
    chmod +x $BUILD_DIR/stop.sh
    
    # Create production README
    cat > $BUILD_DIR/README-PRODUCTION.md << 'EOF'
# WagerKit - Omnichain Betting Platform - Production Bundle

This directory contains the production build of WagerKit - Omnichain Betting Platform.

## Contents

- `contracts/` - Compiled smart contracts and artifacts
- `agent/` - Backend agent service (built)
- `web/` - Frontend web application (built)
- `start.sh` - Production start script
- `stop.sh` - Production stop script

## Deployment

1. Install dependencies:
   ```bash
   pnpm install --prod
   ```

2. Configure environment:
   ```bash
   cp .env.example .env
   # Edit .env with production values
   ```

3. Start services:
   ```bash
   ./start.sh
   ```

4. Stop services:
   ```bash
   ./stop.sh
   ```

## Environment Variables

See `.env.example` for required environment variables.

## Ports

- Backend Agent: 3001
- Frontend Web: 3000

## Health Checks

- Agent Health: http://localhost:3001/health
- Web App: http://localhost:3000

## Support

For issues and support, please refer to the main project repository.
EOF
}

# Generate build report
generate_build_report() {
    log_info "Generating build report..."
    
    local report_file="build-reports/build-report-$TIMESTAMP.txt"
    
    cat > $report_file << EOF
=============================================================================
WAGERKIT - OMNICHAIN BETTING PLATFORM - BUILD REPORT
=============================================================================

Build Timestamp: $(date)
Build Environment: production
Build Version: $(git describe --tags --always 2>/dev/null || echo "unknown")
Git Commit: $(git rev-parse HEAD 2>/dev/null || echo "unknown")

=============================================================================
BUILD SUMMARY
=============================================================================

✓ Smart Contracts: Compiled successfully
✓ Backend Agent: Built successfully  
✓ Frontend Web App: Built successfully
✓ Production Bundle: Created successfully

=============================================================================
BUILD SIZES
=============================================================================

EOF
    
    # Add file sizes
    if [ -d "$BUILD_DIR" ]; then
        echo "Production Bundle Size:" >> $report_file
        du -sh $BUILD_DIR >> $report_file
        echo >> $report_file
        
        echo "Component Sizes:" >> $report_file
        du -sh $BUILD_DIR/*/ >> $report_file
        echo >> $report_file
    fi
    
    # Add package info
    echo "==============================================================================" >> $report_file
    echo "PACKAGE INFORMATION" >> $report_file
    echo "==============================================================================" >> $report_file
    echo >> $report_file
    
    cat package.json | grep -E '"name"|"version"|"description"' >> $report_file || true
    
    log_success "Build report generated: $report_file"
}

# Main build function
main() {
    local command=${1:-"all"}
    local skip_tests=${2:-false}
    
    echo
    log_info "=========================================="
    log_info "Building $PROJECT_NAME"
    log_info "=========================================="
    echo
    
    # Create build reports directory
    mkdir -p build-reports
    
    case $command in
        "all")
            clean_builds
            run_quality_gates $skip_tests
            build_contracts
            build_agent
            build_web
            create_bundle
            generate_build_report
            
            echo
            log_success "=========================================="
            log_success "Build completed successfully!"
            log_success "=========================================="
            log_success "Production bundle: $BUILD_DIR/"
            log_success "Build report: build-reports/build-report-$TIMESTAMP.txt"
            echo
            ;;
        "contracts")
            build_contracts
            ;;
        "agent")
            build_agent
            ;;
        "web")
            build_web
            ;;
        "clean")
            clean_builds
            ;;
        "quality")
            run_quality_gates $skip_tests
            ;;
        "bundle")
            create_bundle
            ;;
        "help"|"-h"|"--help")
            echo "Usage: $0 [command] [options]"
            echo
            echo "Commands:"
            echo "  all        Build all components and create bundle (default)"
            echo "  contracts  Build smart contracts only"
            echo "  agent      Build backend agent only"
            echo "  web        Build frontend web app only"
            echo "  clean      Clean all build directories"
            echo "  quality    Run quality gates only"
            echo "  bundle     Create production bundle only"
            echo "  help       Show this help message"
            echo
            echo "Options:"
            echo "  --skip-tests  Skip running tests during build"
            echo
            ;;
        *)
            log_error "Unknown command: $command"
            main "help"
            exit 1
            ;;
    esac
}

# Handle options
SKIP_TESTS=false
for arg in "$@"; do
    case $arg in
        --skip-tests)
            SKIP_TESTS=true
            shift
            ;;
    esac
done

# Run main function
main "$1" $SKIP_TESTS