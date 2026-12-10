import CommunityChannel, { type ChannelPost } from "@/components/community/community-channel";

export type CommunityPost = ChannelPost;

export type CommunityData = { memberCount: number; canPost: boolean; posts: CommunityPost[] };

/**
 * The clinic's community as a channel. Staff with the Community permission can post and delete their own messages,
 * or any message if they are an owner or administrator. They see how many patients are in it, and nothing about who
 * they are.
 */
export default function CommunityView({ initial }: { initial: CommunityData }) {
  return (
    <CommunityChannel
      title="community"
      subtitle="Updates for everyone who has booked. Patients read along; only doctors post."
      posts={initial.posts}
      canPost={initial.canPost}
      memberCount={initial.memberCount}
    />
  );
}
