import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ThongTinScreen from '../screens/ThongTinScreen';
import HuongDanThucHanhScreen from '../screens/HuongDanThucHanhScreen';
import HuongDanLoiKhanScreen from '../screens/HuongDanLoiKhanScreen';
import DeXuatNhaBanHangScreen from '../screens/DeXuatNhaBanHangScreen';
import TimThayCungScreen from '../screens/TimThayCungScreen';
import HolidayDetailScreen from '../screens/HolidayDetailScreen';

export type ThongTinStackParamList = {
  ThongTinMain: undefined;
  HuongDanThucHanh: undefined;
  HuongDanLoiKhan: undefined;
  DeXuatNhaBanHang: undefined;
  TimThayCung: undefined;
  HolidayDetail: { holidayId: number };
};

const Stack = createNativeStackNavigator<ThongTinStackParamList>();

const ThongTinNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen 
        name="ThongTinMain" 
        component={ThongTinScreen} 
      />
      <Stack.Screen 
        name="HuongDanThucHanh" 
        component={HuongDanThucHanhScreen}
        options={{
          headerShown: true,
          title: 'Hướng dẫn thực hành',
          headerStyle: { backgroundColor: '#ffffff' },
          headerTintColor: '#000000',
        }}
      />
      <Stack.Screen 
        name="HuongDanLoiKhan" 
        component={HuongDanLoiKhanScreen}
        options={{
          headerShown: true,
          title: 'Hướng dẫn lời khấn',
          headerStyle: { backgroundColor: '#ffffff' },
          headerTintColor: '#000000',
        }}
      />
      <Stack.Screen 
        name="DeXuatNhaBanHang" 
        component={DeXuatNhaBanHangScreen}
        options={{
          headerShown: true,
          title: 'Đề xuất nhà bán hàng',
          headerStyle: { backgroundColor: '#ffffff' },
          headerTintColor: '#000000',
        }}
      />
      <Stack.Screen 
        name="TimThayCung" 
        component={TimThayCungScreen}
        options={{
          headerShown: true,
          title: 'Tìm thầy cúng',
          headerStyle: { backgroundColor: '#ffffff' },
          headerTintColor: '#000000',
        }}
      />
      <Stack.Screen 
        name="HolidayDetail" 
        component={HolidayDetailScreen}
        options={{
          headerShown: true,
          title: 'Chi tiết ngày lễ',
          headerStyle: { backgroundColor: '#ffffff' },
          headerTintColor: '#000000',
        }}
      />
    </Stack.Navigator>
  );
};

export default ThongTinNavigator;