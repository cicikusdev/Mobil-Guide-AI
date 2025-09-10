import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert,
  ActivityIndicator,
  Platform,
  Dimensions,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as MediaLibrary from 'expo-media-library';
import * as Speech from 'expo-speech';
import { CONFIG, getApiUrl } from './config';

interface AnalysisResult {
  objects: string[];
  confidence: number;
  processingTime: number;
  timestamp: number;
}

interface BackendResponse {
  objects: string[];  
  confidence: number;
  processingTime: number;
  description?: string;
}

const { width, height } = Dimensions.get('window');

export default function App() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [lastAnalysis, setLastAnalysis] = useState<AnalysisResult | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [cameraPermission, requestPermission] = useCameraPermissions();
  const [mediaPermission, requestMediaPermission] = MediaLibrary.usePermissions();
  const hasPermission = cameraPermission?.granted && mediaPermission?.granted;
  const [cameraReady, setCameraReady] = useState(false);
  const [analysisHistory, setAnalysisHistory] = useState<AnalysisResult[]>([]);
  const [liveStats, setLiveStats] = useState({
    totalAnalyses: 0,
    successfulAnalyses: 0,
    averageConfidence: 0,
    lastUpdate: Date.now()
  });
  
  const camera = useRef<any>(null);
  
  // AI Analysis interval - using useRef for performance
  const analysisInterval = useRef<NodeJS.Timeout | null>(null);
  const lastSpokenText = useRef<string>('');
  const lastAnalysisTime = useRef<number>(0);

  useEffect(() => {
    setupTTS();
    
    // Cleanup on unmount
    return () => {
      if (analysisInterval.current) {
        clearInterval(analysisInterval.current);
      }
      stopSpeaking();
    };
  }, []);



  const setupTTS = useCallback(() => {
    try {
      // expo-speech ile TTS kurulumu
      console.log('expo-speech TTS kuruldu');
    } catch (error) {
      console.log('TTS kurulum hatası:', error);
    }
  }, []);

  const speakText = useCallback(async (text: string) => {
    try {
      setIsSpeaking(true);
      await Speech.speak(text, {
        language: CONFIG.TTS_LANGUAGE,
        rate: CONFIG.TTS_RATE,
        pitch: CONFIG.TTS_PITCH,
      });
      console.log('expo-speech konuşuyor:', text);
    } catch (error) {
      console.log('TTS hatası:', error);
      // Fallback: Alert ile göster
      Alert.alert('AI Sonucu', text);
    } finally {
      setIsSpeaking(false);
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    try {
      Speech.stop();
      console.log('expo-speech durduruldu');
    } catch (error) {
      console.log('TTS durdurma hatası:', error);
    } finally {
      setIsSpeaking(false);
    }
  }, []);

  const startStreaming = useCallback(() => {
    if (!cameraReady) {
      Alert.alert('Kamera Hazır Değil', 'Lütfen kameranın hazır olmasını bekleyin.');
      return;
    }
    
    setIsStreaming(true);
    startRealTimeAnalysis();
    
  }, [cameraReady]);

  const stopStreaming = useCallback(() => {
    setIsStreaming(false);
    stopSpeaking();
    if (analysisInterval.current) {
      clearInterval(analysisInterval.current);
      analysisInterval.current = null;
    }
  }, [stopSpeaking]);

  const startRealTimeAnalysis = useCallback(() => {
    // Clear any existing interval
    if (analysisInterval.current) {
      clearInterval(analysisInterval.current);
    }
    
    console.log('🎥 Gerçek zamanlı analiz döngüsü başlatılıyor...');
    console.log('📊 Analiz geçmişi temizleniyor...');
    
    // Reset analysis history and stats
    setAnalysisHistory([]);
    setLiveStats({
      totalAnalyses: 0,
      successfulAnalyses: 0,
      averageConfidence: 0,
      lastUpdate: Date.now()
    });
    
    // Start new interval with configurable timing
    analysisInterval.current = setInterval(async () => {
      if (isStreaming && camera.current && cameraReady) {
        console.log('📸 Yeni kare analizi başlatılıyor...');
        await analyzeCurrentFrame();
      }
    }, CONFIG.FRAME_INTERVAL);
  }, [isStreaming, cameraReady]);
  const analyzeCurrentFrame = useCallback(async () => {
    if (!camera.current || isAnalyzing || !cameraReady) return;

    // Rate limiting - prevent too frequent analysis
    const now = Date.now();
    if (now - lastAnalysisTime.current < CONFIG.FRAME_INTERVAL) {
      console.log('⏱️ Rate limiting: Çok sık analiz engellendi');
      return;
    }
    lastAnalysisTime.current = now;

    try {
      setIsAnalyzing(true);
      console.log('📸 Kamera karesi çekiliyor...');
      
      // Take photo with configurable quality
      const photo = await camera.current.takePictureAsync({
        quality: CONFIG.CAMERA_QUALITY,
        base64: true,
        skipProcessing: true, // Better performance
      });

      console.log('🤖 AI analizi başlatılıyor...');
      // Send to AI backend
      const result = await sendToAI(photo.base64 || '');
      
      if (result) {
        console.log('✅ AI analiz sonucu:', result);
        setLastAnalysis(result);
        
        // Update analysis history and stats
        setAnalysisHistory(prev => {
          const newHistory = [...prev, result].slice(-20); // Keep last 20 analyses
          return newHistory;
        });
        
        setLiveStats(prev => {
          const newTotal = prev.totalAnalyses + 1;
          const newSuccessful = prev.successfulAnalyses + 1;
          const newAvgConfidence = ((prev.averageConfidence * prev.totalAnalyses) + result.confidence) / newTotal;
          
          console.log(`📊 Canlı İstatistikler: Toplam: ${newTotal}, Başarılı: ${newSuccessful}, Ortalama Güven: %${Math.round(newAvgConfidence * 100)}`);
          
          return {
            totalAnalyses: newTotal,
            successfulAnalyses: newSuccessful,
            averageConfidence: newAvgConfidence,
            lastUpdate: Date.now()
          };
        });
        
        // Only speak if result is different and confidence is high enough
        if (result.confidence >= CONFIG.CONFIDENCE_THRESHOLD) {
          const description = `Görüntüde ${result.objects.join(', ')} tespit edildi. Güven oranı %${Math.round(result.confidence * 100)}`;
          
          if (description !== lastSpokenText.current) {
            console.log('🔊 Yeni sonuç konuşuluyor:', description);
            lastSpokenText.current = description;
            await speakText(description);
          } else {
            console.log('🔇 Aynı sonuç, tekrar konuşulmuyor');
          }
        } else {
          console.log('📉 Düşük güven oranı:', result.confidence);
        }
      } else {
        // Update stats for failed analysis
        setLiveStats(prev => {
          const newTotal = prev.totalAnalyses + 1;
          console.log(`❌ Analiz başarısız. Toplam deneme: ${newTotal}`);
          
          return {
            ...prev,
            totalAnalyses: newTotal,
            lastUpdate: Date.now()
          };
        });
      }

    } catch (error) {
      console.log('❌ Frame analiz hatası:', error);
      
      // Update stats for error
      setLiveStats(prev => {
        const newTotal = prev.totalAnalyses + 1;
        console.log(`❌ Analiz hatası. Toplam deneme: ${newTotal}`);
        
        return {
          ...prev,
          totalAnalyses: newTotal,
          lastUpdate: Date.now()
        };
      });
    } finally {
      setIsAnalyzing(false);
    }
  }, [isAnalyzing, cameraReady, speakText]);

  const sendToAI = useCallback(async (base64Image: string): Promise<AnalysisResult | null> => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT);

      const response = await fetch(getApiUrl(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          image_base64: base64Image,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data: BackendResponse = await response.json();
        
        // Yeni optimize edilmiş format kullan
        if (data.objects && Array.isArray(data.objects)) {
          const objects = data.objects.slice(0, CONFIG.MAX_OBJECTS);
          const confidence = Math.min(data.confidence || 0.8, 1.0);
          const processingTime = data.processingTime || 1.0;
          
          return {
            objects,
            confidence,
            processingTime,
            timestamp: Date.now(),
          };
        } else if (data.description) {
          // Fallback: Legacy format
          const objects = data.description.split(', ').map((s: string) => s.trim()).slice(0, CONFIG.MAX_OBJECTS);
          const confidence = Math.min(data.confidence || 0.8, 1.0);
          const processingTime = data.processingTime || 1.0;
          
          return {
            objects,
            confidence,
            processingTime,
            timestamp: Date.now(),
          };
        } else {
          throw new Error('Invalid response format');
        }
      } else {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
    } catch (error) {
      console.log('❌ AI service hatası:', error);
      return null;
    }
  }, []);

  const takePhoto = useCallback(async () => {
    if (!camera.current || !cameraReady) return;

    try {
      setIsAnalyzing(true);
      
      const photo = await camera.current.takePictureAsync({
        quality: CONFIG.CAMERA_QUALITY,
        base64: true,
      });

      // Save to gallery if permission granted
      if (mediaPermission && photo.uri) {
        try {
          await MediaLibrary.saveToLibraryAsync(photo.uri);
        } catch (saveError) {
          console.log('Fotoğraf kaydedilemedi:', saveError);
        }
      }

      // AI analysis
      const result = await sendToAI(photo.base64 || '');
      if (result) {
        setLastAnalysis(result);
        const description = `Görüntüde ${result.objects.join(', ')} tespit edildi. Güven oranı %${Math.round(result.confidence * 100)}`;
        await speakText(description);
      }

    } catch (error) {
      console.log('Fotoğraf çekme hatası:', error);
      Alert.alert('Hata', 'Fotoğraf çekilirken bir hata oluştu.');
    } finally {
      setIsAnalyzing(false);
    }
  }, [cameraReady, mediaPermission, sendToAI, speakText]);

  const onCameraReady = useCallback(() => {
    setCameraReady(true);
    console.log('Kamera hazır!');
  }, []);

  if (hasPermission === null) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>İzinler kontrol ediliyor...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (hasPermission === false) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.permissionContainer}>
          <Text style={styles.permissionTitle}>🔐 İzinler Gerekli</Text>
          <Text style={styles.permissionText}>
            Bu uygulama kamera ve medya erişimi gerektirir
          </Text>
          <TouchableOpacity style={styles.button} onPress={requestPermission}>
            <Text style={styles.buttonText}>Kamera İzni Ver</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      
      <ScrollView contentInsetAdjustmentBehavior="automatic" style={styles.scrollView}>
        <View style={styles.header}>
          <Text style={styles.title}>🤖 AI Mobil Rehber</Text>
          <Text style={styles.subtitle}>Gerçek zamanlı nesne tanıma</Text>
          {!cameraReady && (
            <Text style={styles.cameraStatus}>📷 Kamera hazırlanıyor...</Text>
          )}
        </View>

        <View style={styles.cameraContainer}>
        <CameraView
          ref={camera}
          style={styles.camera}
          facing={'back'} // Change type to facing and use string literals
                     ratio="16:9"
          onCameraReady={onCameraReady}
          
        />
          
          {/* Streaming indicator overlay */}
          {isStreaming && (
            <View style={styles.streamingIndicator}>
              <View style={styles.liveDot} />
              <Text style={styles.streamingText}>CANLI ANALİZ</Text>
            </View>
          )}
          
          {/* Camera not ready indicator */}
          {!cameraReady && (
            <View style={styles.cameraNotReady}>
              <ActivityIndicator size="large" color="#FFFFFF" />
              <Text style={styles.cameraNotReadyText}>Kamera Yükleniyor...</Text>
            </View>
          )}
        </View>

        <View style={styles.controlsContainer}>
          <TouchableOpacity
            style={[styles.button, isStreaming ? styles.stopButton : styles.startButton]}
            onPress={isStreaming ? stopStreaming : startStreaming}
            disabled={isAnalyzing || !cameraReady}
          >
            <Text style={styles.buttonText}>
              {isStreaming ? '⏹️ Analizi Durdur' : '🎥 Analizi Başlat'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.photoButton]}
            onPress={takePhoto}
            disabled={isAnalyzing || isStreaming || !cameraReady}
          >
            <Text style={styles.buttonText}>📸 Fotoğraf Çek</Text>
          </TouchableOpacity>
        </View>

        {isAnalyzing && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#007AFF" />
            <Text style={styles.loadingText}>AI analiz ediyor...</Text>
          </View>
        )}

        {/* Live Analysis Stats */}
        {isStreaming && (
          <View style={styles.liveStatsContainer}>
            <Text style={styles.liveStatsTitle}>📊 Canlı Analiz İstatistikleri</Text>
            <Text style={styles.liveStatsText}>
              🔄 Toplam Analiz: {liveStats.totalAnalyses}
            </Text>
            <Text style={styles.liveStatsText}>
              ✅ Başarılı: {liveStats.successfulAnalyses}
            </Text>
            <Text style={styles.liveStatsText}>
              📈 Ortalama Güven: %{Math.round(liveStats.averageConfidence * 100)}
            </Text>
            <Text style={styles.liveStatsText}>
              ⏱️ Son Güncelleme: {new Date(liveStats.lastUpdate).toLocaleTimeString()}
            </Text>
          </View>
        )}

        {/* Analysis History */}
        {isStreaming && analysisHistory.length > 0 && (
          <View style={styles.historyContainer}>
            <Text style={styles.historyTitle}>📋 Son Analizler</Text>
            <ScrollView style={styles.historyScroll} showsVerticalScrollIndicator={false}>
              {analysisHistory.slice(-5).reverse().map((analysis, index) => (
                <View key={analysis.timestamp} style={styles.historyItem}>
                  <Text style={styles.historyTime}>
                    {new Date(analysis.timestamp).toLocaleTimeString()}
                  </Text>
                  <Text style={styles.historyObjects}>
                    🎯 {analysis.objects.join(', ')}
                  </Text>
                  <Text style={styles.historyConfidence}>
                    📈 %{Math.round(analysis.confidence * 100)} güven
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {lastAnalysis && (
          <View style={styles.resultContainer}>
            <Text style={styles.resultTitle}>📊 Son Analiz Sonucu</Text>
            <Text style={styles.resultText}>
              🎯 Tespit edilen nesneler: {lastAnalysis.objects.join(', ')}
            </Text>
            <Text style={styles.resultText}>
              📈 Güven oranı: %{Math.round(lastAnalysis.confidence * 100)}
            </Text>
            <Text style={styles.resultText}>
              ⏱️ İşlem süresi: {lastAnalysis.processingTime}s
            </Text>
            
            <TouchableOpacity
              style={[styles.button, styles.ttsButton]}
              onPress={() => {
                const description = `Görüntüde ${lastAnalysis.objects.join(', ')} tespit edildi. Güven oranı %${Math.round(lastAnalysis.confidence * 100)}`;
                speakText(description);
              }}
              disabled={isSpeaking}
            >
              <Text style={styles.buttonText}>
                {isSpeaking ? '🔇 Konuşuyor...' : '🔊 Tekrar Oku'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#212529',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#6C757D',
    textAlign: 'center',
    marginBottom: 8,
  },
  cameraStatus: {
    fontSize: 14,
    color: '#FF6B35',
    fontStyle: 'italic',
  },
  cameraContainer: {
    margin: 20,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000000',
    position: 'relative',
    height: 400,
  },
  camera: {
    flex: 1,
  },
  cameraNotReady: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraNotReadyText: {
    color: '#FFFFFF',
    fontSize: 16,
    marginTop: 10,
  },
  streamingIndicator: {
    position: 'absolute',
    top: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(220, 53, 69, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
    marginRight: 8,
  },
  streamingText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  liveStatsContainer: {
    margin: 20,
    padding: 15,
    backgroundColor: '#E3F2FD',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#2196F3',
  },
  liveStatsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1976D2',
    marginBottom: 10,
  },
  liveStatsText: {
    fontSize: 14,
    color: '#424242',
    marginBottom: 5,
  },
  historyContainer: {
    margin: 20,
    padding: 15,
    backgroundColor: '#F3E5F5',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#9C27B0',
    maxHeight: 200,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#7B1FA2',
    marginBottom: 10,
  },
  historyScroll: {
    maxHeight: 150,
  },
  historyItem: {
    backgroundColor: '#FFFFFF',
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#E1BEE7',
  },
  historyTime: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  historyObjects: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
    marginBottom: 2,
  },
  historyConfidence: {
    fontSize: 12,
    color: '#9C27B0',
  },
  controlsContainer: {
    padding: 20,
    gap: 15,
  },
  button: {
    backgroundColor: '#007AFF',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 10,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  startButton: {
    backgroundColor: '#28A745',
  },
  stopButton: {
    backgroundColor: '#DC3545',
  },
  photoButton: {
    backgroundColor: '#6F42C1',
  },
  ttsButton: {
    backgroundColor: '#FD7E14',
    marginTop: 10,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#6C757D',
  },
  resultContainer: {
    margin: 20,
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E9ECEF',
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212529',
    marginBottom: 15,
    textAlign: 'center',
  },
  resultText: {
    fontSize: 16,
    color: '#495057',
    marginBottom: 8,
    lineHeight: 24,
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  permissionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#212529',
    marginBottom: 16,
  },
  permissionText: {
    fontSize: 16,
    color: '#6C757D',
    marginBottom: 20,
    textAlign: 'center',
    lineHeight: 24,
  },
});
