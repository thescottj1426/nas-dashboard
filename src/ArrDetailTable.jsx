import { Badge, Progress, Table, Text, Title } from '@mantine/core';

function ServiceTable({ name, items, error }) {
  if (error) {
    return (
      <div>
        <Title order={4} mb="xs">{name}</Title>
        <Text c="dimmed" size="sm">{error}</Text>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div>
        <Title order={4} mb="xs">{name}</Title>
        <Text c="dimmed" size="sm">Nothing missing — fully downloaded.</Text>
      </div>
    );
  }

  const isSonarr = items[0].episodeCount !== undefined;

  const rows = items.map((item) => {
    const downloading = item.downloading[0];

    return (
      <Table.Tr key={item.id}>
        <Table.Td>{item.title}</Table.Td>
        <Table.Td>
          {isSonarr ? (
            <Badge color={item.percentOfEpisodes === 0 ? 'red' : 'yellow'} variant="light">
              {item.episodeFileCount} / {item.totalEpisodeCount} episodes
            </Badge>
          ) : (
            <Badge color="red" variant="light">missing</Badge>
          )}
        </Table.Td>
        <Table.Td style={{ minWidth: 180 }}>
          {downloading ? (
            <div>
              <Progress value={downloading.progressPct} size="sm" mb={4} />
              <Text size="xs" c="dimmed">
                {downloading.progressPct}% &middot; {downloading.timeleft ?? 'unknown time'} left
              </Text>
            </div>
          ) : (
            <Text size="xs" c="dimmed">not downloading</Text>
          )}
        </Table.Td>
      </Table.Tr>
    );
  });

  return (
    <div>
      <Title order={4} mb="xs">{name}</Title>
      <Table striped highlightOnHover withTableBorder>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Title</Table.Th>
            <Table.Th>Status</Table.Th>
            <Table.Th>Progress</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>{rows}</Table.Tbody>
      </Table>
    </div>
  );
}

export default function ArrDetailTable({ data }) {
  const services = data ?? [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {services.map((svc) => (
        <ServiceTable key={svc.name} {...svc} />
      ))}
    </div>
  );
}
