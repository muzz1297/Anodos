import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { PersonMenuButton } from '../../components/PersonMenuButton';
import { apiRequest } from '../../lib/api';
import { registerForNotifications } from '../../services/notificationService';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  TouchableOpacity,
} from 'react-native';



const ORANGE = '#FF713B';
const BACKGROUND = '#080B14';
const SURFACE = '#121827';
const BORDER = '#252F42';
const MUTED = '#8B95A5';

export default function SearchFriendsScreen() {
     const [search, setSearch] = useState('');
     const [activePage, setActivePage] = useState<
  'main' | 'incoming' | 'outgoing' | 'circle'
>('main');
  const [users, setUsers] = useState<any[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<any[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<any[]>([]);
  const [outgoingLoading, setOutgoingLoading] = useState(false);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [friends, setFriends] = useState<any[]>([]);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sendingRequestId, setSendingRequestId] = useState<string | null>(null);
 const swipeBackGesture = useMemo(
  () =>
    Gesture.Pan()
      .runOnJS(true)
      .enabled(activePage !== 'main')
      .activeOffsetX(15)
      .failOffsetY([-15, 15])
      .onEnd((event) => {
        if (event.translationX > 70) {
          setActivePage('main');
        }
      }),
  [activePage]
);
  
  useEffect(() => {
    const query = search.trim();

    if (query.length < 2) {
      setUsers([]);
      setError('');
      setLoading(false);
      return;
    }

    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        setError('');

        const data = await apiRequest(
          `/api/friends/search?q=${encodeURIComponent(query)}`
        );

        if (!cancelled) {
          setUsers(data.users || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Search failed'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

useEffect(() => {
  let cancelled = false;

  const loadIncomingRequests = async () => {
    try {
      setRequestsLoading(true);

      const data = await apiRequest(
        '/api/friends/requests/incoming'
      );

      if (!cancelled) {
        setIncomingRequests(data.requests || []);
      }
    } catch (err) {
      console.error('Unable to load incoming requests:', err);
    } finally {
      if (!cancelled) {
        setRequestsLoading(false);
      }
    }
  };

  loadIncomingRequests();

  return () => {
    cancelled = true;
  };
}, []);

useEffect(() => {
  let cancelled = false;

  const loadOutgoingRequests = async () => {
    try {
      setOutgoingLoading(true);

      const data = await apiRequest(
        '/api/friends/requests/sent'
      );

      if (!cancelled) {
        setOutgoingRequests(data.requests || []);
      }
    } catch (err) {
      console.error('Unable to load outgoing requests:', err);
    } finally {
      if (!cancelled) {
        setOutgoingLoading(false);
      }
    }
  };

  loadOutgoingRequests();

  return () => {
    cancelled = true;
  };
}, []);


useEffect(() => {
  let cancelled = false;

  const loadFriends = async () => {
    try {
      setFriendsLoading(true);

      const data = await apiRequest('/api/friends');

      if (!cancelled) {
        setFriends(data.friends || []);
      }
    } catch (err) {
      console.error('Unable to load friends:', err);
    } finally {
      if (!cancelled) {
        setFriendsLoading(false);
      }
    }
  };

  loadFriends();

  return () => {
    cancelled = true;
  };
}, []);



const respondToRequest = async (
  requestId: string,
  action: 'ACCEPT' | 'REJECT'
) => {
  try {
    await apiRequest(
      `/api/friends/requests/${requestId}/respond`,
      'PATCH',
      { action }
    );

    const senderId = incomingRequests.find(
      (request) => request.id === requestId
    )?.user_a.id;

    setError('');
    setIncomingRequests((current) =>
      current.filter((request) => request.id !== requestId)
    );
    setUsers((current) =>
      current.map((user) =>
        user.id === senderId
          ? { ...user, relationship: action === 'ACCEPT' ? 'FRIENDS' : 'NONE' }
          : user
      )
    );

    if (action === 'ACCEPT') {
      try {
        const data = await apiRequest('/api/friends');
        setFriends(data.friends || []);
      } catch {
        setError('Request accepted, but unable to refresh your friends list.');
      }
    }
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : 'Unable to respond to request'
    );
  }
};
const sendFriendRequest = async (targetUserId: string) => {
  setSendingRequestId(targetUserId);

  try {
    await apiRequest(
      '/api/friends/requests',
      'POST',
      { targetUserId }
    );
    // They will want to know the answer.
    registerForNotifications(true);

    setUsers((currentUsers) =>
      currentUsers.map((user) =>
        user.id === targetUserId
          ? { ...user, relationship: 'SENT' }
          : user
      )
    );

    const data = await apiRequest('/api/friends/requests/sent');
    setOutgoingRequests(data.requests || []);

  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : 'Unable to send request'
    );
  } finally {
    setSendingRequestId(null);
  }
};
 
 if (activePage === 'incoming') {
  return (
  <GestureDetector gesture={swipeBackGesture}>
  <View
    style={[styles.container, { backgroundColor: 'transparent' }]}
  >
     
      

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
     {/* BACK BUTTON */}
<TouchableOpacity
  onPress={() => setActivePage('main')}
  style={{
    alignSelf: 'flex-start',
    marginBottom: 38,
  }}
>
  <Text style={{
    color: '#AAB0BE',
    fontSize: 20,
    fontWeight: '500',
  }}>
    ‹ Back
  </Text>
</TouchableOpacity>

{/* PAGE TITLE */}
<Text style={{
  color: '#FFFFFF',
  fontSize: 30,
  fontWeight: '900',
  marginBottom: 18,
}}>
  Incoming Requests
</Text>

        <Text style={{ color: MUTED, fontSize: 13, marginBottom: 18 }}>
          {incomingRequests.length} pending requests
        </Text>

        {error !== '' && (
          <Text style={{ color: '#FF6B6B', marginBottom: 15 }}>{error}</Text>
        )}

        {requestsLoading ? (
          <ActivityIndicator color={ORANGE} size="large" />
        ) : incomingRequests.length === 0 ? (
          <Text style={{ color: MUTED, fontSize: 13 }}>
            
          </Text>
        ) : (
          incomingRequests.map((request) => (
            <View
              key={request.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderBottomColor: BORDER,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: 'rgba(255,113,59,0.13)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 12,
                }}
              >
                <Text style={{ color: ORANGE, fontSize: 17, fontWeight: '900' }}>
                  {(request.user_a.name || request.user_a.username || '?')
                    .charAt(0).toUpperCase()}
                </Text>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '800' }}>
                  {request.user_a.name || request.user_a.username}
                </Text>
                <Text style={{ color: MUTED, fontSize: 12, marginTop: 4 }}>
                  @{request.user_a.username}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => respondToRequest(request.id, 'ACCEPT')}
                style={{
                  backgroundColor: ORANGE,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  borderRadius: 16,
                  marginRight: 7,
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>
                  ACCEPT
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => respondToRequest(request.id, 'REJECT')}
                style={{
                  backgroundColor: SURFACE,
                  borderWidth: 1,
                  borderColor: BORDER,
                  paddingHorizontal: 10,
                  paddingVertical: 9,
                  borderRadius: 16,
                }}
              >
                <Text style={{ color: MUTED, fontSize: 10, fontWeight: '900' }}>
                  IGNORE
                </Text>
              </TouchableOpacity>

              <PersonMenuButton person={request.user_a} />
            </View>
          ))
        )}
     </ScrollView>
</View>
</GestureDetector>
);

}
     if (activePage === 'outgoing') {
  return (
    <GestureDetector gesture={swipeBackGesture}>
      <View
        style={[styles.container, { backgroundColor: 'transparent' }]}
      >
     
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
       {/* BACK BUTTON */}
<TouchableOpacity
  onPress={() => setActivePage('main')}
  style={{
    alignSelf: 'flex-start',
    marginBottom: 38,
  }}
>
  <Text style={{
    color: '#AAB0BE',
    fontSize: 20,
    fontWeight: '500',
  }}>
    ‹ Back
  </Text>
</TouchableOpacity>

{/* PAGE TITLE */}
<Text style={{
  color: '#FFFFFF',
  fontSize: 30,
  fontWeight: '900',
  marginBottom: 18,
}}>
  Sent Requests
</Text>

        <Text style={{ color: MUTED, fontSize: 13, marginBottom: 18 }}>
          {outgoingRequests.length} pending requests
        </Text>

        {outgoingLoading ? (
          <ActivityIndicator color={ORANGE} size="large" />
        ) : outgoingRequests.length === 0 ? (
          <Text style={{ color: MUTED, fontSize: 13 }}>
            You have no pending sent requests.
          </Text>
        ) : (
          outgoingRequests.map((request) => (
            <View
              key={request.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderBottomColor: BORDER,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: 'rgba(255,113,59,0.13)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 12,
                }}
              >
                <Text style={{ color: ORANGE, fontSize: 17, fontWeight: '900' }}>
                  {(request.user_b.name || request.user_b.username || '?')
                    .charAt(0).toUpperCase()}
                </Text>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '800' }}>
                  {request.user_b.name || request.user_b.username}
                </Text>
                <Text style={{ color: MUTED, fontSize: 12, marginTop: 4 }}>
                  @{request.user_b.username}
                </Text>
              </View>

              <Text style={{ color: ORANGE, fontSize: 11, fontWeight: '900' }}>
                PENDING
              </Text>
            </View>
          ))
        )}
     </ScrollView>
</View>
</GestureDetector>
);

}
if (activePage === 'circle') {
  return (
   <GestureDetector gesture={swipeBackGesture}>
  <View
    style={[styles.container, { backgroundColor: 'transparent' }]}
  >
  
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
    
       {/* BACK BUTTON */}
<TouchableOpacity
  onPress={() => setActivePage('main')}
  style={{
    alignSelf: 'flex-start',
    marginBottom: 38,
  }}
>
  <Text style={{
    color: '#AAB0BE',
    fontSize: 20,
    fontWeight: '500',
  }}>
    ‹ Back
  </Text>
</TouchableOpacity>

{/* PAGE TITLE */}
<Text style={{
  color: '#FFFFFF',
  fontSize: 30,
  fontWeight: '900',
  marginBottom: 18,
}}>
  Your Circle
</Text>
        <Text style={{
          color: MUTED,
          fontSize: 13,
          marginBottom: 20,
        }}>
          {friends.length} friends
        </Text>

        {friendsLoading ? (
          <ActivityIndicator color={ORANGE} size="large" />
        ) : friends.length === 0 ? (
          <Text style={{ color: MUTED, fontSize: 13 }}>
            No friends yet. Search above to add your gym friends.
          </Text>
        ) : (
          friends.map((item) => (
            <View
              key={item.connectionId}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: 12,
                borderBottomWidth: 1,
                borderBottomColor: BORDER,
              }}
            >
              <View style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: 'rgba(255,113,59,0.13)',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 12,
              }}>
                <Text style={{
                  color: ORANGE,
                  fontSize: 17,
                  fontWeight: '900',
                }}>
                  {(item.friend.name || item.friend.username || '?')
                    .charAt(0).toUpperCase()}
                </Text>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={{
                  color: '#FFFFFF',
                  fontSize: 14,
                  fontWeight: '800',
                }}>
                  {item.friend.name || item.friend.username}
                </Text>

                <Text style={{
                  color: MUTED,
                  fontSize: 12,
                  marginTop: 4,
                }}>
                  @{item.friend.username}
                </Text>
              </View>

              <Text style={{
                color: '#63D9A0',
                fontSize: 10,
                fontWeight: '800',
              }}>
                FRIEND
              </Text>

              <PersonMenuButton person={item.friend} isFriend />
            </View>
          ))
        )}
     </ScrollView>
</View>
</GestureDetector>
);

}
 return (
  <View
    style={[styles.container, { backgroundColor: 'transparent' }]}
  >
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >     
{/* FRIENDS HEADER */}
<View style={{ marginBottom: 20 }}>
  <Text style={{
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 0.5,
  }}>
    Friends
  </Text>
</View>

{/* SEARCH BAR */}
<View style={{
  flexDirection: 'row',
  alignItems: 'center',
  backgroundColor: SURFACE,
  borderWidth: 1,
  borderColor: BORDER,
  borderRadius: 14,
  paddingHorizontal: 12,
  marginBottom: 14,
}}>
  <Text style={{ fontSize: 17, marginRight: 10 }}>🔍</Text>

  <TextInput
    style={{
      flex: 1,
      color: '#FFFFFF',
      fontSize: 14,
      paddingVertical: 14,
    }}
   placeholder="Search username..."
    placeholderTextColor={MUTED}
    autoCapitalize="none"
    autoCorrect={false}
    value={search}
    onChangeText={setSearch}
  />
</View>


{loading && (
  <ActivityIndicator
    color={ORANGE}
    size="large"
    style={{ marginTop: 20 }}
  />
)}

{error !== '' && (
  <Text style={{ color: '#FF6B6B', marginTop: 15 }}>
    {error}
  </Text>
)}

{search.trim().length >= 2 && !loading && !error && users.length === 0 && (
  <Text style={{ color: MUTED, marginTop: 15 }}>
  No users found. Check the username and try again.
  </Text>
)}



{users.map((user) => (
  <View
    key={user.id}
    style={{
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: 'rgba(255,255,255,0.06)',
    }}
  >
    {/* Avatar */}
    <View
      style={{
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: 'rgba(255,113,59,0.12)',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 11,
      }}
    >
      <Text style={{ color: ORANGE, fontSize: 16, fontWeight: '900' }}>
        {(user.name || user.username || '?').charAt(0).toUpperCase()}
      </Text>
    </View>

    {/* User details */}
    <View style={{ flex: 1 }}>
      <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
        {user.name || user.username}
      </Text>

      <Text style={{ color: MUTED, fontSize: 12, marginTop: 3 }}>
        @{user.username}
      </Text>
    </View>

    {/* Action */}
    {user.relationship === 'NONE' && (
      <TouchableOpacity
        disabled={sendingRequestId === user.id}
        onPress={() => sendFriendRequest(user.id)}
        style={{
          backgroundColor: ORANGE,
          paddingHorizontal: 15,
          paddingVertical: 7,
          borderRadius: 18,
          marginLeft: 8,
        }}
      >
        <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
          {sendingRequestId === user.id ? '...' : '+ Add'}
        </Text>
      </TouchableOpacity>
    )}

    {user.relationship === 'SENT' && (
      <Text style={{ color: MUTED, fontSize: 11, fontWeight: '700' }}>
        Requested
      </Text>
    )}

    {user.relationship === 'FRIENDS' && (
      <Text style={{ color: '#63D9A0', fontSize: 11, fontWeight: '700' }}>
        ✓ Friends
      </Text>
    )}

    {user.relationship === 'RECEIVED' && (
      <Text style={{ color: ORANGE, fontSize: 11, fontWeight: '700' }}>
        Pending
      </Text>
    )}

    <PersonMenuButton
      person={user}
      isFriend={user.relationship === 'FRIENDS'}
    />
  </View>
))}



{/* INCOMING FRIEND REQUESTS */}
<View style={{ marginTop: 12, marginBottom: 12 }}>
  <View style={{
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  }}>
    <Text style={{
      color: '#FFFFFF',
      fontSize: 17,
      fontWeight: '800',
    }}>
      Friend requests
    </Text>

   <TouchableOpacity
  onPress={() => setActivePage('incoming')}
>
  <Text style={{
    color: ORANGE,
    fontSize: 12,
    fontWeight: '800',
  }}>
    {incomingRequests.length} pending ›
  </Text>
</TouchableOpacity>
  </View>
</View>


  {requestsLoading && (
    <ActivityIndicator color={ORANGE} style={{ marginTop: 15 }} />
  )}

  {!requestsLoading && incomingRequests.length === 0 && (
    <Text style={{ color: MUTED, fontSize: 13 }}>
      No pending friend requests.
    </Text>
  )}

{incomingRequests.map((request) => (
  <View
    key={request.id}
    style={{
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 11,
      borderBottomWidth: 1,
      borderBottomColor: BORDER,
    }}
  >
    {/* Avatar */}
    <View
      style={{
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,113,59,0.13)',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
      }}
    >
      <Text style={{ color: ORANGE, fontSize: 16, fontWeight: '900' }}>
        {(request.user_a.name || request.user_a.username || '?')
          .charAt(0).toUpperCase()}
      </Text>
    </View>

    {/* User details */}
    <View style={{ flex: 1 }}>
      <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>
        {request.user_a.name || request.user_a.username}
      </Text>
      <Text style={{ color: MUTED, fontSize: 11, marginTop: 3 }}>
        @{request.user_a.username}
      </Text>
    </View>

    {/* Actions */}
    <TouchableOpacity
      onPress={() => respondToRequest(request.id, 'ACCEPT')}
      style={{
        backgroundColor: ORANGE,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 16,
        marginRight: 6,
      }}
    >
      <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>
        ACCEPT
      </Text>
    </TouchableOpacity>

    <TouchableOpacity
      onPress={() => respondToRequest(request.id, 'REJECT')}
      style={{
        backgroundColor: SURFACE,
        borderWidth: 1,
        borderColor: BORDER,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 16,
      }}
    >
      <Text style={{ color: MUTED, fontSize: 10, fontWeight: '900' }}>
        IGNORE
      </Text>
    </TouchableOpacity>

    <PersonMenuButton person={request.user_a} />
  </View>
))}



{/* SENT FRIEND REQUESTS */}
<View style={{ marginTop: 12, marginBottom: 12 }}>
  <View style={{
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  }}>
  <Text style={{
  color: '#FFFFFF',
  fontSize: 17,
  fontWeight: '800',
}}>
  Sent requests
</Text>

    <TouchableOpacity
  onPress={() => setActivePage('outgoing')}
>
  <Text style={{
    color: ORANGE,
    fontSize: 12,
    fontWeight: '800',
  }}>
    {outgoingRequests.length} pending ›
  </Text>
</TouchableOpacity>
  </View>



  {outgoingLoading ? (
    <ActivityIndicator color={ORANGE} size="small" />
  ) : outgoingRequests.length === 0 ? (
    <View
     style={{
  backgroundColor: 'transparent',
  paddingVertical: 14,
  paddingHorizontal: 0,
}}
    >
      <Text style={{ color: MUTED, fontSize: 13 }}>
        No pending sent requests.
      </Text>
    </View>
  ) : (
   outgoingRequests.slice(0, 3).map((request) => (
      <View
        key={request.id}
       style={{
  flexDirection: 'row',
  alignItems: 'center',
  backgroundColor: 'transparent',
  borderBottomWidth: 1,
  borderBottomColor: BORDER,
  borderRadius: 0,
  paddingVertical: 10,
  paddingHorizontal: 0,
  marginBottom: 0,
}}
      >
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 13,
            backgroundColor: 'rgba(255,113,59,0.13)',
            borderWidth: 1,
            borderColor: 'rgba(255,113,59,0.3)',
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: 12,
          }}
        >
          <Text style={{ color: ORANGE, fontSize: 17, fontWeight: '900' }}>
            {(request.user_b.name || request.user_b.username || '?')
              .charAt(0)
              .toUpperCase()}
          </Text>
        </View>

        <View style={{ flex: 1 }}>
          <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '800' }}>
            {request.user_b.name || request.user_b.username}
          </Text>

          <Text style={{ color: MUTED, fontSize: 11, marginTop: 4 }}>
            @{request.user_b.username}
          </Text>

         
        </View>

        <View
          style={{
            backgroundColor: 'rgba(255,113,59,0.12)',
            paddingHorizontal: 10,
            paddingVertical: 8,
            borderRadius: 9,
          }}
        >
          <Text style={{ color: ORANGE, fontSize: 9, fontWeight: '900' }}>
            PENDING
          </Text>
        </View>
      </View>
    ))
  )}
</View>


          

   
<View style={{ marginTop: 6, marginBottom: 12 }}>
  <View
    style={{
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    }}
  >
    <View>
     <Text style={{
  color: '#FFFFFF',
  fontSize: 18,
  fontWeight: '800',
}}>
  Your circle
</Text>
    </View>

   <TouchableOpacity
  onPress={() => setActivePage('circle')}
>
  <Text style={{
    color: ORANGE,
    fontSize: 12,
    fontWeight: '900',
  }}>
    {friends.length} FRIENDS ›
  </Text>
</TouchableOpacity>
  </View>

  {friendsLoading ? (
    <ActivityIndicator color={ORANGE} size="small" />
  ) : friends.length === 0 ? (
    <View
  style={{
    paddingVertical: 22,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: BORDER,
  }}
>
 <Text
  style={{
    color: MUTED,
    fontSize: 13,
    paddingVertical: 12,
  }}
>
  No friends yet. Search above to add your gym friends.
</Text>
</View>
  ) : (
   friends.slice(0, 3).map((item) => (
  <View
    key={item.connectionId}
    style={{
      flexDirection: 'row',
      alignItems: 'center',
     paddingVertical: 7,
borderBottomWidth: 1,
borderBottomColor: 'rgba(255,255,255,0.06)',
    }}
  >
    {/* Profile avatar */}
    <View
      style={{
      width: 42,
height: 42,
borderRadius: 21,
marginRight: 11,
        backgroundColor: 'rgba(255,113,59,0.12)',
        borderWidth: 1,
        borderColor: 'rgba(255,113,59,0.3)',
        alignItems: 'center',
        justifyContent: 'center',
     
      }}
    >
      <Text style={{ color: ORANGE, fontSize: 16, fontWeight: '900' }}>
        {(item.friend.name || item.friend.username || '?')
          .charAt(0)
          .toUpperCase()}
      </Text>
    </View>

    {/* Friend information */}
    <View style={{ flex: 1 }}>
      <Text
        style={{
          color: '#FFFFFF',
          fontSize: 15,
          fontWeight: '800',
        }}
      >
        {item.friend.name || item.friend.username}
      </Text>

      <Text style={{ color: MUTED, fontSize: 12, marginTop: 4 }}>
        @{item.friend.username}
      </Text>

      
    </View>

    {/* Connection status */}
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View
        style={{
          width: 7,
          height: 7,
          borderRadius: 4,
          backgroundColor: '#63D9A0',
        }}
      />
      <Text
        style={{
          color: '#63D9A0',
          fontSize: 10,
          fontWeight: '800',
        }}
      >
        FRIEND
      </Text>
    </View>

    <PersonMenuButton person={item.friend} isFriend />
  </View>
))
  )}
</View>


</ScrollView>
      </View>
   
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BACKGROUND,
  },
 content: {
  paddingHorizontal: 14,
  paddingTop: 20,
  paddingBottom: 120,
},
  eyebrow: {
    color: MUTED,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 20,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: 1,
  },
  subtitle: {
    color: MUTED,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginTop: 10,
    marginBottom: 36,
  },
 searchCard: {
  backgroundColor: 'transparent',
  borderWidth: 0,
  borderColor: 'transparent',
  borderRadius: 0,
  padding: 0,
  marginBottom: 28,
},
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  description: {
    color: MUTED,
    fontSize: 15,
    lineHeight: 23,
    marginTop: 10,
    marginBottom: 20,
  },
  searchInput: {
    backgroundColor: BACKGROUND,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 15,
    color: '#FFFFFF',
    fontSize: 14,
  },
  hint: {
    color: MUTED,
    fontSize: 11,
    marginTop: 12,
  },
emptyCard: {
  backgroundColor: 'transparent',
  borderWidth: 0,
  borderRadius: 0,
  paddingHorizontal: 0,
  paddingVertical: 12,
},
  emptyTitle: {
  color: ORANGE,
  fontSize: 16,
  fontWeight: '900',
  letterSpacing: 0.5,
  marginBottom: 8,
},
  emptyText: {
  color: MUTED,
  fontSize: 14,
  lineHeight: 22,
},
});
