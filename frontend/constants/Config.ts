import Constants from 'expo-constants';
import { Platform } from 'react-native';

const getBackendUrl = () => {
    // 1. Use environment variable if defined
    if (process.env.EXPO_PUBLIC_BACKEND_URL) {
        return process.env.EXPO_PUBLIC_BACKEND_URL;
    }

    // 2. In development, use the Expo host URI to connect to the machine's IP (for physical devices)
    if (__DEV__) {
        const hostUri = Constants.expoConfig?.hostUri;
        if (hostUri) {
            const ip = hostUri.split(':')[0];
            return `http://${ip}:8001`;
        }
    }

    // 3. Fallback for iOS Simulator or Web
    if (Platform.OS === 'ios' || Platform.OS === 'web') {
        return 'http://localhost:8001';
    }

    // 4. Fallback for Android Emulator (special IP)
    if (Platform.OS === 'android') {
        return 'http://10.0.2.2:8001';
    }

    return 'http://localhost:8001';
};

export const BACKEND_URL = getBackendUrl();
