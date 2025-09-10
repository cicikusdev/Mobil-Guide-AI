# 🧠 Mobile Guide - AI-Powered Mobile Application

## 🎯 Project Goal

Provide real-time object detection using the phone camera and give voice feedback to the user. Aimed to improve environmental awareness for visually impaired or visually challenged individuals.

## 🏗️ Architecture

```
📱 React Native App (Mobile)
    ↓
🤖 Python AI Service (YOLOv5)
```

## 🚀 Quick Start

### Requirements

* Node.js 22+ (for the mobile app)
* Python 3.12+ (for the AI service)

### 1. Clone the Project

```bash
git clone https://github.com/cicikusdev/Mobile-Guide-AI.git
cd mobile-camera
```

### 3. Start the Mobile App

```bash
cd mobile-guide
npm install
npx expo start --clear
```

## 📱 Mobile Application (React Native)

### Features

* 📸 Camera access and photo capture
* 🔍 Send images to backend for analysis
* 🎯 User-friendly interface
* 📊 Display analysis results

### Setup

```bash
cd mobile-guide
npm install
npm start
```

### Usage

1. Open the app
2. Grant camera permission
3. Take a photo
4. Click "Analyze Image"
5. Wait for AI analysis
6. View the result

## 🤖 AI Service (Python + YOLOv5)

### Features

* 🧠 Object detection with YOLOv5
* 🌍 Supports 80+ COCO classes
* 🇹🇷 Outputs in Turkish
* ⚡ Fast inference

### Setup

```bash
cd ai-service
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

### Model Info

* **Model**: YOLOv5s (small, fast)
* **Classes**: 80 COCO classes
* **Confidence Threshold**: 0.5
* **Language**: Turkish output

### Services

* **AI Service**: Port 8000

### API Test

```bash
# AI service health check
curl http://localhost:8000/health
```

### Mobile Test

* Android Emulator
* iOS Simulator (macOS)
* Physical device

## 🚧 Development

### Project Structure

```
mobile-camera/
├── mobile-guide/          # React Native app
├── ai-service/            # Python AI service
├── docker-compose.yml     # Docker orchestration
└── README.md              # This file
```

### Contributing

1. Fork the repo
2. Create a feature branch
3. Commit changes
4. Push branch
5. Create a Pull Request

## 👥 Team

* **Developer**: Umay Ece Mantar
* **Project**: Mobile Guide

## 🔗 Useful Links

* [EAS Build](https://expo.dev/accounts/cicikusdev/projects/mobil-rehber/builds/9a457458-1666-4457-ad48-36c22f52ce1c)
* [React Native Docs](https://reactnative.dev/)
* [FastAPI Docs](https://fastapi.tiangolo.com/)
* [YOLOv5](https://github.com/ultralytics/yolov5)
* [Docker Docs](https://docs.docker.com/)

## 📞 Contact

* **Email**: [[umayece0@gmail.com](mailto:umayece0@gmail.com)]
---

**Note**: This project is under development. Additional security measures are required for production use.
