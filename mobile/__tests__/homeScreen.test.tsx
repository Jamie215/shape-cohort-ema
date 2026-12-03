import { render } from '@testing-library/react-native';
import { HomeScreen } from '../src/screens/HomeScreen';
import { useApp } from '../src/application/AppProvider';
import { useStudy } from '../src/application/useResource';
import { Study } from '../src/domain/models';

jest.mock('../src/application/AppProvider', () => ({ useApp: jest.fn() }));
jest.mock('../src/application/useResource', () => ({ useStudy: jest.fn() }));
jest.mock('../src/design/StudyVideo', () => ({ StudyVideo: () => null }));
jest.mock('@expo/vector-icons/Feather', () => () => null);
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: jest.fn(),
  useNavigation: () => ({ navigate: jest.fn() }),
}));

const study: Study = {
  id: 'demo',
  day: 3,
  totalDays: 7,
  completedInBurst: 8,
  checkIns: [{ id: 'a', slot: 1, time: '8:00 AM', status: 'completed' }],
};

test('Home shows burst progress as completed out of the burst total', () => {
  jest.mocked(useApp).mockReturnValue({
    session: { token: 't', participant: { firstName: 'Alex' } },
    demo: false,
  } as unknown as ReturnType<typeof useApp>);
  jest.mocked(useStudy).mockReturnValue({
    state: { status: 'ready', data: study },
    reload: jest.fn(),
  });
  const ui = render(<HomeScreen />);
  expect(ui.getByText('Day 3 of 7')).toBeTruthy();
  expect(ui.getByText('8 of 21 check-ins completed so far')).toBeTruthy();
});
