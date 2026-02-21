import ConversationNode from "./ConversationNode";
import ToolCallNode from "./ToolCallNode";
import APIRequestNode from "./APIRequestNode";
import EndCallNode from "./EndCallNode";
import IntegrationNode from "./IntegrationNode";
import GlobalNode from "./GlobalNode";
import TaskNode from "./TaskNode";

export const nodeTypes = {
  conversation: ConversationNode,
  tool_call: ToolCallNode,
  api_request: APIRequestNode,
  end_call: EndCallNode,
  integration: IntegrationNode,
  global: GlobalNode,
  task: TaskNode,
};
