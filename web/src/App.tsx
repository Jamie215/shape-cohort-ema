import { Component, ReactNode, useRef } from 'react';
import { AppProvider, AppSettings } from './application/AppProvider';
import { RouterProvider, useRouter } from './application/router';
import { Button, Notice, ResourceState, Screen } from './design/components';
import { TabBar } from './design/TabBar';
import { ConfirmationScreen } from './screens/ConfirmationScreen';
import { GuideScreen } from './screens/GuideScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { QuestionnaireScreen } from './screens/QuestionnaireScreen';
import './styles.css';

export type ShapeEmaProps = AppSettings;

class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <Screen>
        <h2 className="se-title">Unable to display the check-ins</h2>
        <Notice message="Please reload the page. If this keeps happening, contact the study team." />
        <Button
          label="Try again"
          onClick={() => this.setState({ failed: false })}
        />
      </Screen>
    ) : (
      this.props.children
    );
  }
}

function Stages() {
  const { stage, navigate } = useRouter();
  switch (stage.name) {
    case 'questionnaire':
      return (
        <QuestionnaireScreen
          key={stage.checkIn.id}
          checkIn={stage.checkIn}
          studyDay={stage.studyDay}
        />
      );
    case 'confirmation':
      return <ConfirmationScreen checkIn={stage.checkIn} />;
    case 'home':
    case 'guide':
    case 'profile':
      return (
        <>
          {stage.name === 'home' ? (
            <HomeScreen />
          ) : stage.name === 'guide' ? (
            <GuideScreen />
          ) : (
            <ProfileScreen />
          )}
          <TabBar
            current={stage.name}
            onSelect={(tab) => navigate({ name: tab })}
          />
        </>
      );
  }
}

/**
 * The whole app as a React component. React hosts can render this directly;
 * other hosts use mountShapeEma. Everything is inside one element with the
 * class "shape-ema", which scopes all of the app's styles.
 */
export function ShapeEmaApp(props: ShapeEmaProps) {
  const root = useRef<HTMLDivElement>(null);
  return (
    <div className="shape-ema" ref={root}>
      <ErrorBoundary>
        <AppProvider
          settings={props}
          fallback={({ loading, expired, message, retry }) => (
            <Screen>
              {expired ? (
                <Notice message="Your session has ended. Please sign in again to continue." />
              ) : (
                <ResourceState
                  loading={loading}
                  message={message}
                  retry={retry}
                />
              )}
            </Screen>
          )}
        >
          <RouterProvider rootRef={root}>
            <Stages />
          </RouterProvider>
        </AppProvider>
      </ErrorBoundary>
    </div>
  );
}
