class IPCVisualizer {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.processes = [];
        this.connections = [];
        this.dataPackets = [];
        this.isSimulating = false;
        this.currentIPCType = 'pipe';
        this.messageQueue = { x: 400, y: 200, messages: [], maxMessages: 3 };
        this.sharedMemory = { x: 400, y: 300, content: null, access: [1, 2] };
        
        this.setupEventListeners();
        this.initializeProcesses();
    }

    setupEventListeners() {
        document.getElementById('startBtn').addEventListener('click', () => this.toggleSimulation());
        document.getElementById('resetBtn').addEventListener('click', () => this.reset());
        document.getElementById('ipcType').addEventListener('change', (e) => {
            this.currentIPCType = e.target.value;
            this.reset();
            this.initializeProcesses();
        });
        document.getElementById('sendBtn').addEventListener('click', () => this.sendMessage());
        document.getElementById('messageInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });
    }

    toggleSimulation() {
        this.isSimulating = !this.isSimulating;
        document.getElementById('startBtn').textContent = this.isSimulating ? 'Stop' : 'Start';
        if (!this.isSimulating) this.reset();
    }

    sendMessage() {
        const messageInput = document.getElementById('messageInput');
        const message = messageInput.value.trim();
        const sourceId = parseInt(document.getElementById('sourceProcess').value);
        const targetId = parseInt(document.getElementById('targetProcess').value);
        
        if (message) {
            this.currentMessage = message;
            this.currentSourceId = sourceId;
            this.currentTargetId = targetId;
            messageInput.value = '';
            this.startSimulation();
        }
    }

    initializeProcesses() {
        this.processes = [
            { id: 1, x: 100, y: 200, name: 'Process 1' },
            { id: 2, x: 700, y: 200, name: 'Process 2' }
        ];

        this.connections = [];
        if (this.currentIPCType === 'pipe') {
            this.connections.push(
                { type: 'pipe', from: this.processes[0], to: this.processes[1] },
                { type: 'pipe', from: this.processes[1], to: this.processes[0] }
            );
        } else if (this.currentIPCType === 'messageQueue') {
            this.connections.push(
                { type: 'messageQueue', from: this.processes[0], to: this.messageQueue },
                { type: 'messageQueue', from: this.processes[1], to: this.messageQueue }
            );
        } else if (this.currentIPCType === 'sharedMemory') {
            this.connections.push(
                { type: 'sharedMemory', from: this.processes[0], to: this.sharedMemory },
                { type: 'sharedMemory', from: this.processes[1], to: this.sharedMemory }
            );
        }

        this.log(`Initialized ${this.currentIPCType} communication network`);
        this.draw();
    }

    startSimulation() {
        if (!this.isSimulating) return;

        const sourceProcess = this.processes.find(p => p.id === this.currentSourceId);
        const targetProcess = this.processes.find(p => p.id === this.currentTargetId);

        if (this.currentIPCType === 'sharedMemory' && 
            !this.sharedMemory.access.includes(this.currentTargetId)) {
            this.log(`Error: Process ${this.currentTargetId} unauthorized for shared memory`);
            return;
        }

        if (this.currentIPCType === 'messageQueue') {
            this.handleMessageQueue(sourceProcess, targetProcess);
        } else {
            this.handleDirectCommunication(sourceProcess, targetProcess);
        }
    }

    handleMessageQueue(source, target) {
        // 1. Check queue capacity
        if (this.messageQueue.messages.length >= this.messageQueue.maxMessages) {
            this.log(`Error: Message queue full`);
            return;
        }
    
        // 2. Create packet object
        const queuePacket = {
            x: source.x,
            y: source.y,
            progress: 0,
            message: this.currentMessage,
            source: source,
            target: this.messageQueue,
            phase: 'toKernel',
            received: false
        };
    
        // 3. Add to active packets and log
        this.dataPackets.push(queuePacket);
        this.log(`Process ${source.id} → Kernel: "${this.currentMessage}"`);
    
        // 4. Animation logic
        const animateToKernel = () => {
            if (!this.isSimulating) return;
    
            // Update packet position
            queuePacket.progress += 0.03;
            queuePacket.x = queuePacket.source.x + 
                (queuePacket.target.x - queuePacket.source.x) * queuePacket.progress;
            queuePacket.y = queuePacket.source.y + 
                (queuePacket.target.y - queuePacket.source.y) * queuePacket.progress;
    
            // 5. When packet reaches queue
            if (queuePacket.progress >= 1 && !queuePacket.received) {
                queuePacket.received = true;
                this.messageQueue.messages.push(queuePacket);
                this.log(`Kernel: Stored message "${queuePacket.message}"`);
                this.scheduleDelivery(target);
                
                // Force UI update
                this.draw(); // ← CRITICAL FIX
            }
    
            // Continue animation until completion
            if (queuePacket.progress < 1) {
                this.draw(); // ← REGULAR UPDATES
                requestAnimationFrame(animateToKernel);
            }
        };
    
        animateToKernel();
    }

    scheduleDelivery(target) {
        setTimeout(() => {
            if (this.messageQueue.messages.length > 0 && this.isSimulating) {
                const storedPacket = this.messageQueue.messages.shift();
                const deliveryPacket = {
                    x: this.messageQueue.x,
                    y: this.messageQueue.y,
                    progress: 0,
                    message: storedPacket.message,
                    source: this.messageQueue,
                    target: target,
                    phase: 'fromKernel',
                    received: false
                };
                this.dataPackets.push(deliveryPacket);
                this.animateDelivery();
            }
        }, 2000);
    }

    animateDelivery() {
        const animate = () => {
            if (!this.isSimulating) return;

            this.dataPackets.forEach(packet => {
                if (packet.phase === 'fromKernel') {
                    packet.progress += 0.03;
                    packet.x = packet.source.x + 
                        (packet.target.x - packet.source.x) * packet.progress;
                    packet.y = packet.source.y + 
                        (packet.target.y - packet.source.y) * packet.progress;

                    if (packet.progress >= 1 && !packet.received) {
                        packet.received = true;
                        this.log(`Process ${packet.target.id} ← Kernel: "${packet.message}"`);
                    }
                }
            });

            this.draw();
            if (this.isSimulating) requestAnimationFrame(animate);
        };
        animate();
    }

    handleDirectCommunication(source, target) {
        const packet = {
            x: source.x,
            y: source.y,
            progress: 0,
            received: false,
            message: this.currentMessage,
            source: source,
            target: this.currentIPCType === 'sharedMemory' ? this.sharedMemory : target,
            phase: this.currentIPCType === 'sharedMemory' ? 'toMemory' : 'direct'
        };

        this.dataPackets.push(packet);
        this.log(`Process ${source.id} sent: "${this.currentMessage}"`);

        const animate = () => {
            if (!this.isSimulating) return;

            this.dataPackets.forEach(packet => {
                packet.progress += 0.02;
                packet.x = packet.source.x + (packet.target.x - packet.source.x) * packet.progress;
                packet.y = packet.source.y + (packet.target.y - packet.source.y) * packet.progress;

                if (packet.progress >= 1 && !packet.received) {
                    if (this.currentIPCType === 'sharedMemory' && packet.phase === 'toMemory') {
                        this.sharedMemory.content = packet.message;
                        packet.received = true;
                        this.log(`Shared memory updated: "${packet.message}"`);
                        this.dataPackets.push({
                            x: 400, y: 300,
                            progress: 0,
                            message: packet.message,
                            source: packet.source,
                            target: target,
                            phase: 'fromMemory'
                        });
                    } else {
                        this.log(`Process ${packet.target.id} received: "${packet.message}"`);
                        packet.received = true;
                    }
                }
            });

            this.dataPackets = this.dataPackets.filter(packet => 
                !(packet.progress >= 1 && (packet.phase === 'fromQueue' || packet.phase === 'fromMemory')) &&
                packet.progress < 1.2
            );

            this.draw();
            requestAnimationFrame(animate);
        };

        animate();
    }

    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw connections
        this.connections.forEach(conn => {
            this.ctx.beginPath();
            this.ctx.strokeStyle = this.getConnectionColor(conn.type);
            this.ctx.lineWidth = 2;
            this.ctx.moveTo(conn.from.x, conn.from.y);
            this.ctx.lineTo(conn.to.x, conn.to.y);
            this.ctx.stroke();
        });

        // Draw IPC-specific elements
        if (this.currentIPCType === 'messageQueue') {
            this.drawMessageQueue();
        } else if (this.currentIPCType === 'sharedMemory') {
            this.drawSharedMemory();
        }

        // Draw processes
        this.processes.forEach(process => {
            this.ctx.beginPath();
            this.ctx.fillStyle = '#3498db';
            this.ctx.arc(process.x, process.y, 30, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.strokeStyle = '#2980b9';
            this.ctx.stroke();

            this.ctx.fillStyle = 'white';
            this.ctx.font = 'bold 14px -apple-system';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(process.name, process.x, process.y);
        });

        // Draw data packets
        this.dataPackets.forEach(packet => {
            if (packet.phase !== 'toKernel' || !packet.received) {
                this.ctx.beginPath();
                this.ctx.fillStyle = '#f1c40f';
                this.ctx.arc(packet.x, packet.y, 5, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.strokeStyle = '#f39c12';
                this.ctx.stroke();
            }

            if (packet.phase === 'toKernel' && packet.progress < 0.8) {
                this.ctx.fillStyle = '#2c3e50';
                this.ctx.font = 'italic 10px -apple-system';
                this.ctx.textAlign = 'center';
                this.ctx.fillText(packet.message, packet.x, packet.y - 15);
            }
        });

        // IPC type label
        this.ctx.fillStyle = '#2c3e50';
        this.ctx.font = '16px -apple-system';
        this.ctx.fillText(
            `Current IPC Method: ${this.currentIPCType.replace(/([A-Z])/g, ' $1').toUpperCase()}`,
            this.canvas.width/2, 
            30
        );
    }

    drawMessageQueue() {
        this.ctx.fillStyle = '#e67e22';
        this.ctx.fillRect(370, 180, 60, 40);
        this.ctx.strokeStyle = '#d35400';
        this.ctx.strokeRect(370, 180, 60, 40);
        
        this.ctx.fillStyle = 'white';
        this.ctx.font = '12px -apple-system';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(`Queue: ${this.messageQueue.messages.length}/${this.messageQueue.maxMessages}`, 400, 200);
        
        this.messageQueue.messages.forEach((msg, index) => {
            this.ctx.fillStyle = '#2c3e50';
            this.ctx.font = 'italic 10px -apple-system';
            this.ctx.textAlign = 'left';
            this.ctx.fillText(`"${msg.message}"`, 375, 215 + (index * 15));
        });
    }

    drawSharedMemory() {
        this.ctx.fillStyle = '#9b59b6';
        this.ctx.fillRect(360, 275, 80, 50);
        this.ctx.strokeStyle = '#8e44ad';
        this.ctx.strokeRect(360, 275, 80, 50);
        
        this.ctx.fillStyle = 'white';
        this.ctx.font = '12px -apple-system';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('Shared Memory', 400, 290);
        if (this.sharedMemory.content) {
            this.ctx.font = 'italic 11px -apple-system';
            this.ctx.fillText(`"${this.sharedMemory.content}"`, 400, 310);
        }
    }

    getConnectionColor(type) {
        return {
            'pipe': '#3498db',
            'messageQueue': '#e67e22',
            'sharedMemory': '#9b59b6'
        }[type] || '#2c3e50';
    }

    reset() {
        this.isSimulating = false;
        this.dataPackets = [];
        this.messageQueue.messages = [];
        this.sharedMemory.content = null;
        this.log('Simulation reset');
        this.draw();
    }

    log(message) {
        const logContent = document.getElementById('logContent');
        const entry = document.createElement('div');
        entry.className = 'log-entry';
        entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
        logContent.appendChild(entry);
        logContent.scrollTop = logContent.scrollHeight;
    }
}

window.addEventListener('load', () => new IPCVisualizer());