/**
 * 앱이 쓰는 AsyncStorage — 네이티브는 원본 그대로, 웹은 이름표를 붙인다(appStorage.web.ts).
 *
 * ⚠️ `@react-native-async-storage/async-storage` 를 직접 import 하지 말 것. 네이티브에서는
 *    차이가 없지만 웹에서는 같은 도메인의 다른 서비스와 키가 섞인다.
 */
export { default } from '@react-native-async-storage/async-storage';
