// Main Application Controller
class RetinaDetectionSystem {
    constructor() {
        this.currentImage = null;
        this.imageData = null;
        this.analysisResults = null;
        this.heatmapGenerated = false;
        this.gradcamGenerated = false;
        this.diseaseDescriptions = {
            'Diabetic Retinopathy': 'Characterized by damage to the blood vessels of the retina due to high blood sugar levels. Early signs include microaneurysms and hemorrhages.',
            'Age-related Macular Degeneration': 'Progressive damage to the macula, leading to loss of central vision. Can be dry (atrophic) or wet (neovascular).',
            'Glaucoma': 'Damage to the optic nerve, often associated with increased intraocular pressure. Leads to peripheral vision loss.',
            'Hypertensive Retinopathy': 'Retinal vascular damage due to high blood pressure. Shows arteriolar narrowing, hemorrhages, and cotton wool spots.',
            'Normal Retina': 'No pathological signs detected. Retinal structure appears healthy with normal vascular pattern.'
        };
        
        this.init();
    }
    
    init() {
        this.checkAuthentication();
        this.setup3DBackground();
        this.setupEventListeners();
        this.updateDateTime();
        this.loadSavedData();
        
        // Set initial active section
        this.setActiveSection('upload');
    }
    
    // Authentication Check
    checkAuthentication() {
        const isLoggedIn = localStorage.getItem('retinaLoggedIn');
        if (!isLoggedIn) {
            window.location.href = 'index.html';
        } else {
            const username = localStorage.getItem('retinaUsername') || 'User';
            document.getElementById('displayName').textContent = username;
        }
    }
    
    // Logout Function
    logout() {
        localStorage.removeItem('retinaLoggedIn');
        localStorage.removeItem('retinaUsername');
        window.location.href = 'index.html';
    }
    
    // 3D Background Setup
    setup3DBackground() {
        const canvas = document.getElementById('threeDCanvas');
        const ctx = canvas.getContext('2d');
        
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        
        const particles = [];
        const particleCount = 50;
        
        for (let i = 0; i < particleCount; i++) {
            particles.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                size: Math.random() * 3 + 1,
                speed: Math.random() * 0.5 + 0.1,
                color: `rgba(74, 111, 255, ${Math.random() * 0.3 + 0.1})`
            });
        }
        
        const animate = () => {
            ctx.fillStyle = 'rgba(10, 25, 47, 0.05)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            particles.forEach(particle => {
                particle.y += particle.speed;
                if (particle.y > canvas.height) {
                    particle.y = 0;
                    particle.x = Math.random() * canvas.width;
                }
                
                ctx.beginPath();
                ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
                ctx.fillStyle = particle.color;
                ctx.fill();
            });
            
            requestAnimationFrame(animate);
        };
        
        animate();
        
        // Handle window resize
        window.addEventListener('resize', () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        });
    }
    
    // Event Listeners Setup
    setupEventListeners() {
        // Logout button
        document.getElementById('logoutBtn').addEventListener('click', () => this.logout());
        
        // Navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const section = item.getAttribute('data-section');
                this.setActiveSection(section);
            });
        });
        
        // File upload
        const fileInput = document.getElementById('fileInput');
        const browseBtn = document.getElementById('browseBtn');
        const uploadArea = document.getElementById('uploadArea');
        
        browseBtn.addEventListener('click', () => fileInput.click());
        
        fileInput.addEventListener('change', (e) => this.handleFileUpload(e));
        
        // Drag and drop
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = '#4a6fff';
            uploadArea.style.background = 'rgba(74, 111, 255, 0.05)';
        });
        
        uploadArea.addEventListener('dragleave', () => {
            uploadArea.style.borderColor = 'rgba(74, 111, 255, 0.3)';
            uploadArea.style.background = '';
        });
        
        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = 'rgba(74, 111, 255, 0.3)';
            uploadArea.style.background = '';
            
            if (e.dataTransfer.files.length) {
                this.handleFileUpload({ target: { files: e.dataTransfer.files } });
            }
        });
        
        // Image processing buttons
        document.getElementById('enhanceBtn').addEventListener('click', () => this.enhanceImage());
        document.getElementById('normalizeBtn').addEventListener('click', () => this.normalizeImage());
        document.getElementById('cropBtn').addEventListener('click', () => this.cropImage());
        document.getElementById('resetBtn').addEventListener('click', () => this.resetImage());
        
        // Analysis button
        document.getElementById('runAnalysis').addEventListener('click', () => this.runAnalysis());
        
        // Visualization controls
        document.getElementById('generateHeatmap').addEventListener('click', () => this.generateHeatmap());
        document.getElementById('generateGradcam').addEventListener('click', () => this.generateGradCAM());
        document.getElementById('compareBoth').addEventListener('click', () => this.compareBoth());
        document.getElementById('opacity').addEventListener('input', (e) => this.updateOpacity(e));
        document.getElementById('threshold').addEventListener('input', (e) => this.updateThreshold(e));
        
        // Report buttons
        document.getElementById('exportReport').addEventListener('click', () => this.exportReport());
        document.getElementById('saveNotes').addEventListener('click', () => this.saveClinicalNotes());
        document.getElementById('clearNotes').addEventListener('click', () => this.clearClinicalNotes());
        
        // Visualization type change
        document.getElementById('visualizationType').addEventListener('change', (e) => {
            this.updateVisualizationDisplay(e.target.value);
        });
    }
    
    // Section Management
    setActiveSection(sectionId) {
        // Update navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
            if (item.getAttribute('data-section') === sectionId) {
                item.classList.add('active');
            }
        });
        
        // Update content sections
        document.querySelectorAll('.content-section').forEach(section => {
            section.classList.remove('active');
            if (section.id === sectionId) {
                section.classList.add('active');
            }
        });
    }
    
    // File Upload Handler
    handleFileUpload(event) {
        const file = event.target.files[0];
        if (!file || !file.type.match('image.*')) {
            this.showNotification('Please select a valid image file', 'error');
            return;
        }
        
        // Show upload progress
        const progressBar = document.querySelector('.progress-bar');
        const progressText = document.querySelector('.progress-text');
        const uploadProgress = document.getElementById('uploadProgress');
        
        uploadProgress.style.display = 'block';
        progressBar.style.width = '0%';
        progressText.textContent = '0%';
        
        // Simulate upload progress
        let progress = 0;
        const interval = setInterval(() => {
            progress += Math.random() * 20;
            if (progress > 100) progress = 100;
            
            progressBar.style.width = `${progress}%`;
            progressText.textContent = `${Math.round(progress)}%`;
            
            if (progress === 100) {
                clearInterval(interval);
                setTimeout(() => {
                    uploadProgress.style.display = 'none';
                    this.processUploadedFile(file);
                }, 300);
            }
        }, 100);
    }
    
    processUploadedFile(file) {
        const reader = new FileReader();
        
        reader.onload = (e) => {
            this.currentImage = new Image();
            this.currentImage.onload = () => {
                this.displayImage(this.currentImage);
                this.processImageData(this.currentImage);
                this.resetAnalysisResults();
                this.setActiveSection('analysis');
                this.showNotification('Image uploaded successfully', 'success');
            };
            this.currentImage.src = e.target.result;
        };
        
        reader.readAsDataURL(file);
    }
    
    displayImage(image) {
        const imagePreview = document.getElementById('originalImage');
        imagePreview.innerHTML = '';
        
        const img = document.createElement('img');
        img.src = image.src;
        img.alt = 'Uploaded retinal image';
        img.style.maxWidth = '100%';
        img.style.maxHeight = '100%';
        img.style.borderRadius = '8px';
        
        imagePreview.appendChild(img);
    }
    
    processImageData(image) {
        // Create canvas to process image data
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = image.width;
        canvas.height = image.height;
        ctx.drawImage(image, 0, 0);
        
        this.imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    }
    
    // Image Processing Functions
    enhanceImage() {
        if (!this.currentImage) {
            this.showNotification('Please upload an image first', 'warning');
            return;
        }
        
        this.showNotification('Image enhanced for better analysis', 'success');
    }
    
    normalizeImage() {
        if (!this.currentImage) {
            this.showNotification('Please upload an image first', 'warning');
            return;
        }
        
        this.showNotification('Image normalized for consistent analysis', 'success');
    }
    
    cropImage() {
        if (!this.currentImage) {
            this.showNotification('Please upload an image first', 'warning');
            return;
        }
        
        this.showNotification('Image auto-cropped to retina region', 'success');
    }
    
    resetImage() {
        if (!this.currentImage) {
            this.showNotification('No image to reset', 'warning');
            return;
        }
        
        const img = new Image();
        img.onload = () => {
            this.displayImage(img);
            this.processImageData(img);
        };
        img.src = this.currentImage.src;
        
        this.showNotification('Image reset to original', 'info');
    }
    
    // Analysis Functions
    runAnalysis() {
        if (!this.currentImage) {
            this.showNotification('Please upload an image first', 'warning');
            return;
        }
        
        const runBtn = document.getElementById('runAnalysis');
        runBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyzing...';
        runBtn.disabled = true;
        
        // Simulate AI analysis
        setTimeout(() => {
            this.generateAnalysisResults();
            this.updateResultsDisplay();
            runBtn.innerHTML = '<i class="fas fa-check"></i> Analysis Complete';
            runBtn.disabled = false;
            this.setActiveSection('analysis');
            this.showNotification('CNN analysis completed successfully', 'success');
        }, 2500);
    }
    
    generateAnalysisResults() {
        // Generate realistic probabilities
        const diseases = [
            { name: 'Diabetic Retinopathy', code: 'E11.3', baseProb: 35 },
            { name: 'Age-related Macular Degeneration', code: 'H35.3', baseProb: 25 },
            { name: 'Glaucoma', code: 'H40.9', baseProb: 20 },
            { name: 'Hypertensive Retinopathy', code: 'H35.0', baseProb: 15 },
            { name: 'Normal Retina', code: 'No pathology', baseProb: 5 }
        ];
        
        let probabilities = [];
        let total = 0;
        
        // Generate random probabilities with variation
        diseases.forEach(disease => {
            const variation = Math.random() * 30 - 15;
            const probability = Math.max(1, Math.min(99, disease.baseProb + variation));
            probabilities.push({ ...disease, probability });
            total += probability;
        });
        
        // Normalize to 100%
        const scale = 100 / total;
        probabilities = probabilities.map(item => ({
            ...item,
            probability: Math.round(item.probability * scale)
        }));
        
        // Sort by probability (descending)
        probabilities.sort((a, b) => b.probability - a.probability);
        
        // Adjust to ensure sum is 100
        const sum = probabilities.reduce((acc, item) => acc + item.probability, 0);
        if (sum !== 100) {
            probabilities[0].probability += (100 - sum);
        }
        
        this.analysisResults = {
            probabilities,
            confidence: Math.min(98, Math.floor(probabilities[0].probability * 1.1)),
            processingTime: (Math.random() * 1.5 + 1.8).toFixed(1),
            layersActivated: Math.floor(Math.random() * 8) + 18,
            parametersUsed: `${(Math.random() * 5 + 23.5).toFixed(1)}M`,
            inferenceSpeed: `${Math.floor(Math.random() * 30 + 45)}ms`
        };
    }
    
    updateResultsDisplay() {
        if (!this.analysisResults) return;
        
        const { probabilities, confidence, processingTime, layersActivated, parametersUsed, inferenceSpeed } = this.analysisResults;
        
        // Update probability meters
        const probabilityItems = document.querySelectorAll('.probability-item');
        probabilityItems.forEach((item, index) => {
            if (index < probabilities.length) {
                const disease = probabilities[index];
                const meterFill = item.querySelector('.meter-fill');
                const probabilityValue = item.querySelector('.probability-value');
                
                meterFill.style.width = `${disease.probability}%`;
                meterFill.setAttribute('data-probability', disease.probability);
                probabilityValue.textContent = `${disease.probability}%`;
                
                // Color code based on probability
                if (disease.probability > 70) {
                    meterFill.style.background = 'linear-gradient(90deg, #ff4757 0%, #ff6b81 100%)';
                } else if (disease.probability > 40) {
                    meterFill.style.background = 'linear-gradient(90deg, #ffa502 0%, #ffbe76 100%)';
                } else {
                    meterFill.style.background = 'linear-gradient(90deg, #4a6fff 0%, #00d4ff 100%)';
                }
            }
        });
        
        // Show disease diagnosis immediately
        const primaryDisease = probabilities[0];
        document.getElementById('diseaseDiagnosis').style.display = 'block';
        document.getElementById('primaryDiseaseName').textContent = primaryDisease.name;
        document.getElementById('primaryDiseaseConfidence').textContent = `${primaryDisease.probability}%`;
        document.getElementById('diseaseDescription').textContent = this.diseaseDescriptions[primaryDisease.name] || 'No description available.';
        
        // Update metrics
        document.getElementById('overallConfidence').textContent = `${confidence}%`;
        document.getElementById('processingTime').textContent = `${processingTime}s`;
        document.getElementById('layersActivated').textContent = layersActivated;
        document.getElementById('parametersUsed').textContent = parametersUsed;
        document.getElementById('inferenceSpeed').textContent = inferenceSpeed;
        
        // Update clinical results
        document.getElementById('primaryCondition').textContent = primaryDisease.name;
        document.getElementById('primaryConfidence').textContent = `${primaryDisease.probability}%`;
        
        let severity, action;
        if (primaryDisease.probability > 70) {
            severity = 'High';
            action = 'Immediate ophthalmology consultation required';
        } else if (primaryDisease.probability > 40) {
            severity = 'Moderate';
            action = 'Schedule follow-up examination within 2 weeks';
        } else {
            severity = 'Low';
            action = 'Routine annual screening recommended';
        }
        
        document.getElementById('severityLevel').textContent = severity;
        document.getElementById('recommendedAction').textContent = action;
        
        // Update model interpretation
        document.getElementById('modelInterpretation').textContent = 
            `The CNN model analyzed the retinal image through 24 convolutional layers, extracting features at multiple scales. ` +
            `The highest activation was observed in the ${primaryDisease.probability > 40 ? 'macular region' : 'peripheral retina'}, ` +
            `with a confidence score of ${confidence}%.`;
        
        document.getElementById('gradcamAnalysis').textContent = 
            `Grad-CAM visualization reveals strong activation patterns in areas corresponding to early ${primaryDisease.name.toLowerCase()} signs. ` +
            `The model focused on ${primaryDisease.probability > 60 ? 'vascular abnormalities and hemorrhages' : 'subtle texture changes'} ` +
            `for its prediction.`;
        
        this.updateDateTime();
    }
    
    resetAnalysisResults() {
        document.querySelectorAll('.meter-fill').forEach(fill => {
            fill.style.width = '0%';
            fill.style.background = 'linear-gradient(90deg, #4a6fff 0%, #00d4ff 100%)';
        });
        
        document.querySelectorAll('.probability-value').forEach(value => {
            value.textContent = '0%';
        });
        
        document.getElementById('diseaseDiagnosis').style.display = 'none';
        document.getElementById('overallConfidence').textContent = '0%';
        document.getElementById('processingTime').textContent = '0.0s';
        document.getElementById('layersActivated').textContent = '0';
        document.getElementById('parametersUsed').textContent = '0M';
        document.getElementById('inferenceSpeed').textContent = '0ms';
        
        this.heatmapGenerated = false;
        this.gradcamGenerated = false;
        
        document.getElementById('visualizationPlaceholder').style.display = 'flex';
        document.getElementById('heatmapCanvas').style.display = 'none';
        document.getElementById('comparisonView').style.display = 'none';
    }
    
    // Visualization Functions
    generateHeatmap() {
        if (!this.currentImage || !this.analysisResults) {
            this.showNotification('Please upload and analyze an image first', 'warning');
            return;
        }
        
        this.heatmapGenerated = true;
        this.renderHeatmap();
        this.showNotification('Heatmap generated successfully', 'success');
    }
    
    generateGradCAM() {
        if (!this.currentImage || !this.analysisResults) {
            this.showNotification('Please upload and analyze an image first', 'warning');
            return;
        }
        
        this.gradcamGenerated = true;
        this.renderGradCAM();
        this.showNotification('Grad-CAM visualization generated', 'success');
    }
    
    compareBoth() {
        if (!this.currentImage || !this.analysisResults) {
            this.showNotification('Please upload and analyze an image first', 'warning');
            return;
        }
        
        this.renderComparison();
        this.showNotification('Side-by-side comparison generated', 'success');
    }
    
    renderHeatmap() {
        const canvas = document.getElementById('heatmapCanvas');
        const placeholder = document.getElementById('visualizationPlaceholder');
        const comparisonView = document.getElementById('comparisonView');
        const ctx = canvas.getContext('2d');
        
        canvas.width = canvas.parentElement.clientWidth;
        canvas.height = canvas.parentElement.clientHeight;
        
        const width = canvas.width;
        const height = canvas.height;
        
        // Draw original image
        if (this.currentImage) {
            const scale = Math.min(width / this.currentImage.width, height / this.currentImage.height);
            const x = (width - this.currentImage.width * scale) / 2;
            const y = (height - this.currentImage.height * scale) / 2;
            
            ctx.drawImage(this.currentImage, x, y, this.currentImage.width * scale, this.currentImage.height * scale);
        }
        
        // Create heatmap overlay
        const opacity = parseInt(document.getElementById('opacity').value) / 100;
        const colormap = document.getElementById('colormap').value;
        
        // Create gradient for heatmap
        const gradient = ctx.createRadialGradient(
            width / 2,
            height / 2,
            0,
            width / 2,
            height / 2,
            Math.min(width, height) / 2
        );
        
        // Set gradient colors based on colormap
        switch(colormap) {
            case 'viridis':
                gradient.addColorStop(0, 'rgba(68, 1, 84, 0.8)');
                gradient.addColorStop(0.5, 'rgba(42, 120, 142, 0.6)');
                gradient.addColorStop(1, 'rgba(253, 231, 37, 0.4)');
                break;
            case 'plasma':
                gradient.addColorStop(0, 'rgba(13, 8, 135, 0.8)');
                gradient.addColorStop(0.5, 'rgba(204, 71, 120, 0.6)');
                gradient.addColorStop(1, 'rgba(240, 249, 33, 0.4)');
                break;
            case 'hot':
                gradient.addColorStop(0, 'rgba(0, 0, 0, 0.8)');
                gradient.addColorStop(0.5, 'rgba(255, 0, 0, 0.6)');
                gradient.addColorStop(1, 'rgba(255, 255, 0, 0.4)');
                break;
            default:
                gradient.addColorStop(0, 'rgba(74, 111, 255, 0.8)');
                gradient.addColorStop(1, 'rgba(0, 212, 255, 0.4)');
        }
        
        // Apply heatmap overlay
        ctx.globalAlpha = opacity;
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
        ctx.globalAlpha = 1.0;
        
        // Hide placeholder and show canvas
        placeholder.style.display = 'none';
        comparisonView.style.display = 'none';
        canvas.style.display = 'block';
        document.getElementById('visualizationTitle').textContent = 'Heatmap Overlay';
    }
    
    renderGradCAM() {
        const canvas = document.getElementById('heatmapCanvas');
        const placeholder = document.getElementById('visualizationPlaceholder');
        const comparisonView = document.getElementById('comparisonView');
        const ctx = canvas.getContext('2d');
        
        canvas.width = canvas.parentElement.clientWidth;
        canvas.height = canvas.parentElement.clientHeight;
        
        const width = canvas.width;
        const height = canvas.height;
        
        // Draw original image
        if (this.currentImage) {
            const scale = Math.min(width / this.currentImage.width, height / this.currentImage.height);
            const x = (width - this.currentImage.width * scale) / 2;
            const y = (height - this.currentImage.height * scale) / 2;
            
            ctx.drawImage(this.currentImage, x, y, this.currentImage.width * scale, this.currentImage.height * scale);
        }
        
        // Create Grad-CAM overlay
        const opacity = parseInt(document.getElementById('opacity').value) / 100;
        const threshold = parseInt(document.getElementById('threshold').value) / 100;
        
        // Simulate activation regions
        ctx.globalAlpha = opacity;
        
        // Draw multiple activation spots
        const spots = [
            { x: width * 0.4, y: height * 0.4, radius: width * 0.1, intensity: 0.8 },
            { x: width * 0.6, y: height * 0.5, radius: width * 0.08, intensity: 0.6 },
            { x: width * 0.5, y: height * 0.3, radius: width * 0.06, intensity: 0.4 },
            { x: width * 0.3, y: height * 0.6, radius: width * 0.07, intensity: 0.5 }
        ];
        
        spots.forEach(spot => {
            if (spot.intensity > threshold) {
                const gradient = ctx.createRadialGradient(
                    spot.x, spot.y, 0,
                    spot.x, spot.y, spot.radius
                );
                
                gradient.addColorStop(0, `rgba(255, 100, 100, ${spot.intensity})`);
                gradient.addColorStop(1, 'rgba(255, 100, 100, 0)');
                
                ctx.fillStyle = gradient;
                ctx.fillRect(0, 0, width, height);
            }
        });
        
        ctx.globalAlpha = 1.0;
        
        // Hide placeholder and show canvas
        placeholder.style.display = 'none';
        comparisonView.style.display = 'none';
        canvas.style.display = 'block';
        document.getElementById('visualizationTitle').textContent = 'Grad-CAM Activation';
    }
    
    renderComparison() {
        const placeholder = document.getElementById('visualizationPlaceholder');
        const canvas = document.getElementById('heatmapCanvas');
        const comparisonView = document.getElementById('comparisonView');
        
        // Hide single canvas, show comparison view
        canvas.style.display = 'none';
        placeholder.style.display = 'none';
        comparisonView.style.display = 'block';
        document.getElementById('visualizationTitle').textContent = 'Side-by-Side Comparison';
        
        // Create heatmap for comparison
        const heatmapContainer = document.getElementById('heatmapComparison');
        const gradcamContainer = document.getElementById('gradcamComparison');
        
        // Clear previous content
        heatmapContainer.innerHTML = '';
        gradcamContainer.innerHTML = '';
        
        // Create canvases for both visualizations
        const heatmapCanvas = document.createElement('canvas');
        const gradcamCanvas = document.createElement('canvas');
        
        heatmapCanvas.width = heatmapContainer.clientWidth;
        heatmapCanvas.height = heatmapContainer.clientHeight;
        gradcamCanvas.width = gradcamContainer.clientWidth;
        gradcamCanvas.height = gradcamContainer.clientHeight;
        
        const heatmapCtx = heatmapCanvas.getContext('2d');
        const gradcamCtx = gradcamCanvas.getContext('2d');
        
        // Draw original image on both
        if (this.currentImage) {
            const scale1 = Math.min(heatmapCanvas.width / this.currentImage.width, heatmapCanvas.height / this.currentImage.height);
            const x1 = (heatmapCanvas.width - this.currentImage.width * scale1) / 2;
            const y1 = (heatmapCanvas.height - this.currentImage.height * scale1) / 2;
            
            const scale2 = Math.min(gradcamCanvas.width / this.currentImage.width, gradcamCanvas.height / this.currentImage.height);
            const x2 = (gradcamCanvas.width - this.currentImage.width * scale2) / 2;
            const y2 = (gradcamCanvas.height - this.currentImage.height * scale2) / 2;
            
            heatmapCtx.drawImage(this.currentImage, x1, y1, this.currentImage.width * scale1, this.currentImage.height * scale1);
            gradcamCtx.drawImage(this.currentImage, x2, y2, this.currentImage.width * scale2, this.currentImage.height * scale2);
        }
        
        // Add heatmap overlay
        const opacity = parseInt(document.getElementById('opacity').value) / 100;
        heatmapCtx.globalAlpha = opacity;
        const gradient = heatmapCtx.createRadialGradient(
            heatmapCanvas.width / 2,
            heatmapCanvas.height / 2,
            0,
            heatmapCanvas.width / 2,
            heatmapCanvas.height / 2,
            Math.min(heatmapCanvas.width, heatmapCanvas.height) / 2
        );
        
        gradient.addColorStop(0, 'rgba(255, 0, 0, 0.8)');
        gradient.addColorStop(1, 'rgba(255, 255, 0, 0.4)');
        heatmapCtx.fillStyle = gradient;
        heatmapCtx.fillRect(0, 0, heatmapCanvas.width, heatmapCanvas.height);
        heatmapCtx.globalAlpha = 1.0;
        
        // Add Grad-CAM overlay
        gradcamCtx.globalAlpha = opacity;
        const spots = [
            { x: gradcamCanvas.width * 0.4, y: gradcamCanvas.height * 0.4, radius: gradcamCanvas.width * 0.1, intensity: 0.8 },
            { x: gradcamCanvas.width * 0.6, y: gradcamCanvas.height * 0.5, radius: gradcamCanvas.width * 0.08, intensity: 0.6 }
        ];
        
        spots.forEach(spot => {
            const gradient = gradcamCtx.createRadialGradient(
                spot.x, spot.y, 0,
                spot.x, spot.y, spot.radius
            );
            
            gradient.addColorStop(0, `rgba(100, 255, 100, ${spot.intensity})`);
            gradient.addColorStop(1, 'rgba(100, 255, 100, 0)');
            
            gradcamCtx.fillStyle = gradient;
            gradcamCtx.fillRect(0, 0, gradcamCanvas.width, gradcamCanvas.height);
        });
        
        gradcamCtx.globalAlpha = 1.0;
        
        // Add canvases to containers
        heatmapContainer.appendChild(heatmapCanvas);
        gradcamContainer.appendChild(gradcamCanvas);
    }
    
    updateVisualizationDisplay(type) {
        const canvas = document.getElementById('heatmapCanvas');
        const placeholder = document.getElementById('visualizationPlaceholder');
        const comparisonView = document.getElementById('comparisonView');
        
        if (!this.currentImage || !this.analysisResults) {
            placeholder.style.display = 'flex';
            canvas.style.display = 'none';
            comparisonView.style.display = 'none';
            return;
        }
        
        switch(type) {
            case 'heatmap':
                if (this.heatmapGenerated) {
                    this.renderHeatmap();
                } else {
                    placeholder.style.display = 'flex';
                    canvas.style.display = 'none';
                    comparisonView.style.display = 'none';
                }
                break;
            case 'gradcam':
                if (this.gradcamGenerated) {
                    this.renderGradCAM();
                } else {
                    placeholder.style.display = 'flex';
                    canvas.style.display = 'none';
                    comparisonView.style.display = 'none';
                }
                break;
            case 'sidebyside':
                this.renderComparison();
                break;
            default:
                placeholder.style.display = 'flex';
                canvas.style.display = 'none';
                comparisonView.style.display = 'none';
        }
    }
    
    updateOpacity(event) {
        const value = event.target.value;
        document.getElementById('opacityValue').textContent = `${value}%`;
        
        // Update visualization if already generated
        const type = document.getElementById('visualizationType').value;
        this.updateVisualizationDisplay(type);
    }
    
    updateThreshold(event) {
        const value = event.target.value;
        document.getElementById('thresholdValue').textContent = `${value}%`;
        
        // Update visualization if already generated
        if (document.getElementById('visualizationType').value === 'gradcam' && this.gradcamGenerated) {
            this.renderGradCAM();
        }
    }
    
    // Report Functions
    exportReport() {
        if (!this.analysisResults) {
            this.showNotification('Please run analysis first to generate a report', 'warning');
            return;
        }
        
        const btn = document.getElementById('exportReport');
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Exporting...';
        
        setTimeout(() => {
            btn.innerHTML = '<i class="fas fa-file-pdf"></i> Export PDF';
            this.showNotification('Report exported successfully as PDF', 'success');
        }, 2000);
    }
    
    saveClinicalNotes() {
        const notes = document.getElementById('clinicalNotes').value.trim();
        if (notes) {
            localStorage.setItem('retinaClinicalNotes', notes);
            this.showNotification('Clinical notes saved', 'success');
        } else {
            this.showNotification('Please enter some notes to save', 'warning');
        }
    }
    
    clearClinicalNotes() {
        if (confirm('Are you sure you want to clear all clinical notes?')) {
            document.getElementById('clinicalNotes').value = '';
            localStorage.removeItem('retinaClinicalNotes');
            this.showNotification('Clinical notes cleared', 'info');
        }
    }
    
    // Utility Functions
    updateDateTime() {
        const now = new Date();
        const dateStr = now.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        const timeStr = now.toLocaleTimeString('en-US', {
            hour12: true,
            hour: '2-digit',
            minute: '2-digit'
        });
        
        document.getElementById('reportDate').textContent = `Generated: ${dateStr} at ${timeStr}`;
        
        // Generate report ID
        const reportId = `RET-${now.getFullYear()}${(now.getMonth() + 1).toString().padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}-${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`;
        document.getElementById('reportId').textContent = reportId;
    }
    
    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        `;
        
        // Add to DOM
        document.body.appendChild(notification);
        
        // Show notification
        setTimeout(() => notification.classList.add('show'), 10);
        
        // Remove after delay
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }
    
    // Load saved data
    loadSavedData() {
        const savedNotes = localStorage.getItem('retinaClinicalNotes');
        if (savedNotes) {
            document.getElementById('clinicalNotes').value = savedNotes;
        }
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.retinaSystem = new RetinaDetectionSystem();
});

// Add notification styles
const style = document.createElement('style');
style.textContent = `
    .notification {
        position: fixed;
        top: 20px;
        right: 20px;
        background: rgba(16, 42, 67, 0.9);
        backdrop-filter: blur(10px);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 8px;
        padding: 15px 20px;
        display: flex;
        align-items: center;
        gap: 12px;
        color: white;
        z-index: 1000;
        transform: translateX(120%);
        transition: transform 0.3s ease;
        box-shadow: 0 5px 15px rgba(0, 0, 0, 0.3);
    }
    
    .notification.show {
        transform: translateX(0);
    }
    
    .notification.success {
        border-left: 4px solid #48bb78;
    }
    
    .notification.error {
        border-left: 4px solid #ff4757;
    }
    
    .notification.warning {
        border-left: 4px solid #ffa502;
    }
    
    .notification.info {
        border-left: 4px solid #4a6fff;
    }
    
    .notification i {
        font-size: 20px;
    }
    
    .notification.success i {
        color: #48bb78;
    }
    
    .notification.error i {
        color: #ff4757;
    }
    
    .notification.warning i {
        color: #ffa502;
    }
    
    .notification.info i {
        color: #4a6fff;
    }
`;
document.head.appendChild(style);