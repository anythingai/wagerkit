#!/bin/bash

# =============================================================================
# WAGERKIT - OMNICHAIN BETTING PLATFORM - DEVELOPMENT ENVIRONMENT SCRIPT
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
AGENT_PORT=3001
WEB_PORT=3000
PROJECT_NAME="WagerKit - Omnichain Betting Platform"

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

log_service() {
    echo -e "${CYAN}[SERVICE]${NC} $1"
}

# Check if port is in use
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null ; then
        return 0  # Port is in use
    else
        return 1  # Port is free
    fi
}

# Kill process on port
kill_port() {
    local port=$1
    local pid=$(lsof -ti:$port)
    if [ ! -z "$pid" ]; then
        log_warning "Killing existing process on port $port (PID: $pid)"
        kill -9 $pid
        sleep 2
    fi
}

# Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."
    
    # Check if dependencies are installed
    if [ ! -d "node_modules" ]; then
        log_error "Dependencies not installed. Run 'pnpm setup' first."
        exit 1
    fi
    
    # Check if environment files exist
    if [ ! -f ".env" ]; then
        log_warning ".env file not found. Creating from .env.example..."
        cp .env.example .env
    fi
    
    if [ ! -f "apps/web/.env.local" ]; then
        log_warning "Web app .env.local not found. Run 'pnpm setup' first."
        exit 1
    fi
    
    if [ ! -f "apps/agent/.env" ]; then
        log_warning "Agent .env not found. Run 'pnpm setup' first."
        exit 1
    fi
    
    log_success "Prerequisites check passed"
}

# Build contracts if needed
build_contracts() {
    log_info "Building smart contracts..."
    
    if pnpm --filter @wagerkit/contracts run build > /dev/null 2>&1; then
        log_success "Smart contracts built successfully"
    else
        log_warning "Failed to build contracts - continuing without compiled contracts"
    fi
}

# Start services in development mode
start_services() {
    log_info "Starting development services..."
    
    # Check and kill existing processes on ports
    if check_port $AGENT_PORT; then
        log_warning "Port $AGENT_PORT is already in use"
        kill_port $AGENT_PORT
    fi
    
    if check_port $WEB_PORT; then
        log_warning "Port $WEB_PORT is already in use"
        kill_port $WEB_PORT
    fi
    
    # Create logs directory if it doesn't exist
    mkdir -p logs
    
    log_service "Starting backend agent service on port $AGENT_PORT..."
    log_service "Starting frontend web app on port $WEB_PORT..."
    
    # Use concurrently to run both services
    npx concurrently \
        --prefix "[{name}]" \
        --prefix-colors "cyan,magenta" \
        --kill-others \
        --restart-tries 3 \
        -n "agent,web" \
        "cd apps/agent && pnpm dev" \
        "cd apps/web && pnpm dev"
}

# Start services with process management
start_services_pm() {
    log_info "Starting services with process management..."
    
    # Function to cleanup background jobs
    cleanup() {
        log_warning "Shutting down services..."
        jobs -p | xargs -r kill
        exit 0
    }
    
    # Trap cleanup on exit
    trap cleanup SIGINT SIGTERM
    
    # Start agent in background
    log_service "Starting agent service..."
    (
        cd apps/agent
        pnpm dev 2>&1 | sed 's/^/[AGENT] /'
    ) &
    AGENT_PID=$!
    
    # Wait a bit for agent to start
    sleep 3
    
    # Start web app in background
    log_service "Starting web application..."
    (
        cd apps/web
        pnpm dev 2>&1 | sed 's/^/[WEB] /'
    ) &
    WEB_PID=$!
    
    # Wait for services to be ready
    log_info "Waiting for services to be ready..."
    
    # Wait for agent service
    local agent_ready=false
    for i in {1..30}; do
        if check_port $AGENT_PORT; then
            agent_ready=true
            break
        fi
        sleep 1
    done
    
    # Wait for web service
    local web_ready=false
    for i in {1..30}; do
        if check_port $WEB_PORT; then
            web_ready=true
            break
        fi
        sleep 1
    done
    
    # Show service status
    echo
    log_success "=========================================="
    log_success "$PROJECT_NAME - Development Environment"
    log_success "=========================================="
    
    if [ "$agent_ready" = true ]; then
        log_success "✓ Backend Agent: http://localhost:$AGENT_PORT"
        log_success "  └── Health Check: http://localhost:$AGENT_PORT/health"
        log_success "  └── API Docs: http://localhost:$AGENT_PORT/api-docs"
    else
        log_error "✗ Backend Agent: Failed to start"
    fi
    
    if [ "$web_ready" = true ]; then
        log_success "✓ Frontend Web App: http://localhost:$WEB_PORT"
    else
        log_error "✗ Frontend Web App: Failed to start"
    fi
    
    echo
    log_info "Services are running. Press Ctrl+C to stop all services."
    echo
    log_info "Useful commands:"
    log_info "  - View logs: tail -f logs/combined.log"
    log_info "  - Restart agent: pnpm agent:dev"
    log_info "  - Restart web: pnpm web:dev"
    log_info "  - Build contracts: pnpm contracts:compile"
    echo
    
    # Wait for background processes
    wait
}

# Show service information
show_info() {
    echo
    log_info "=========================================="
    log_info "Development Environment Information"
    log_info "=========================================="
    log_info "Project: $PROJECT_NAME"
    log_info "Environment: development"
    echo
    log_info "Services:"
    log_info "  Backend Agent:     http://localhost:$AGENT_PORT"
    log_info "  Frontend Web App:  http://localhost:$WEB_PORT"
    echo
    log_info "API Endpoints:"
    log_info "  Health Check:      http://localhost:$AGENT_PORT/health"
    log_info "  Plan Bet:         http://localhost:$AGENT_PORT/api/plan"
    log_info "  Execute Bet:      http://localhost:$AGENT_PORT/api/execute"
    log_info "  Hedge Position:   http://localhost:$AGENT_PORT/api/hedge"
    log_info "  Process Payout:   http://localhost:$AGENT_PORT/api/payout"
    echo
    log_info "Blockchain Networks:"
    log_info "  Chain A (Sepolia):     ID 11155111"
    log_info "  Chain B (Base Sepolia): ID 84532"
    echo
    log_info "Useful Commands:"
    log_info "  pnpm dev              # Start all services"
    log_info "  pnpm build            # Build all workspaces"
    log_info "  pnpm test             # Run all tests"
    log_info "  pnpm lint             # Lint all code"
    log_info "  pnpm demo             # Run end-to-end demo"
    echo
}

# Main function
main() {
    local command=${1:-"start"}
    
    case $command in
        "start")
            echo
            log_info "=========================================="
            log_info "Starting $PROJECT_NAME Development Environment"
            log_info "=========================================="
            echo
            
            check_prerequisites
            build_contracts
            start_services
            ;;
        "info")
            show_info
            ;;
        "stop")
            log_info "Stopping development services..."
            kill_port $AGENT_PORT
            kill_port $WEB_PORT
            log_success "Services stopped"
            ;;
        "restart")
            log_info "Restarting development services..."
            kill_port $AGENT_PORT
            kill_port $WEB_PORT
            sleep 2
            main "start"
            ;;
        "help"|"-h"|"--help")
            echo "Usage: $0 [command]"
            echo
            echo "Commands:"
            echo "  start     Start development environment (default)"
            echo "  info      Show service information"
            echo "  stop      Stop all services"
            echo "  restart   Restart all services"
            echo "  help      Show this help message"
            echo
            ;;
        *)
            log_error "Unknown command: $command"
            main "help"
            exit 1
            ;;
    esac
}

# Run main function with all arguments
main "$@"